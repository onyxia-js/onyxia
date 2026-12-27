import { type } from 'arktype'
import type { Scenario } from 'onyxia/scenarios/index.js'

const target = type({ button: 'string>0', 'region?': 'string>0' })
  .or({ text: 'string>0' })
  .or({ testId: 'string>0' })

const step = type({ tap: target }).or({ wait: target }).or({ command: 'string>0' })
const recipe = type({
  title: 'string>0',
  open: /^\/(?![\/\\])/,
  kind: "'shot' | 'video'",
  'scenario?': 'string>0',
  'fixture?': 'string>0',
  'command?': 'string>0',
  'ready?': target,
  'play?': step.array(),
  '+': 'reject',
})

const identifier = /^[a-zA-Z][\w-]*$/

/** An exact accessible button name, visible text or test ID. */
export type GalleryTarget = typeof target.infer

/** One route and its ordered interactions. Use ready for the initial state and a final wait for the result. */
export type GalleryRecipe = Omit<typeof recipe.infer, 'scenario'> & { scenario?: Scenario | string }

/** Group feature-owned recipes under stable IDs independent of their display titles. */
export function gallery(group: string, entries: Record<string, GalleryRecipe>) {
  if (!identifier.test(group)) {
    throw new Error('Invalid gallery group')
  }

  return Object.entries(entries).map(([key, input]) => {
    // Validate the ID while preserving the definition for in-process playback.
    const entry =
      typeof input.scenario === 'object' ? { ...input, scenario: input.scenario.id } : input

    const id = group + '.' + key

    if (!identifier.test(key) || !recipe.allows(entry)) {
      throw new Error('Invalid gallery recipe ' + id)
    }

    return { ...input, group, id }
  })
}

/** Host operations for one isolated session. The runner owns teardown even on failure. */
export interface GalleryDriver {
  /** Activate the named scenario before navigation. The host must clear it after capture. */
  activate?(scenario: Scenario | string): Promise<void>
  /** Navigate in a fresh environment with the requested fixture already installed. */
  open(path: string, fixture?: string): Promise<void>
  /** Invoke a registered action and reject failed outcomes. */
  command(id: string): Promise<void>
  /** Wait for a unique visible target. */
  wait(target: GalleryTarget): Promise<void>
  /** Activate a unique visible target. */
  tap(target: GalleryTarget): Promise<void>
  /** Start recording after setup, or do nothing when checking interactions. */
  record(): Promise<void>
  /** Wait for layout and assets before sampling. */
  settle(): Promise<void>
}

/** Replay the real UI flow before the host saves a screenshot or finishes a video. */
export async function playGalleryEntry(entry: GalleryRecipe, driver: GalleryDriver) {
  if (entry.scenario) {
    if (!driver.activate) {
      throw new Error(
        'Missing scenario driver for ' +
          (typeof entry.scenario === 'string' ? entry.scenario : entry.scenario.id),
      )
    }

    await driver.activate(entry.scenario)
  }

  await driver.open(entry.open, entry.fixture)
  if (entry.command) {
    await driver.command(entry.command)
  }

  if (entry.ready) {
    await driver.wait(entry.ready)
  }

  await driver.settle()
  if (entry.kind === 'video') {
    await driver.record()
  }

  for (const action of entry.play ?? []) {
    if ('tap' in action) {
      await driver.tap(action.tap)
    } else if ('command' in action) {
      await driver.command(action.command)
    } else {
      await driver.wait(action.wait)
    }
  }

  if (entry.play?.length) {
    await driver.settle()
  }
}
