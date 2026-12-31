import { type } from 'arktype'
import type { Scenario } from 'onyxia/scenarios/index.js'

const name = type(/\S/)
const scope = type({ dialog: name, '+': 'reject' }).or({ region: name, '+': 'reject' })
const target = type({ button: name, 'within?': scope, '+': 'reject' })
  .or({ button: name, region: name, '+': 'reject' })
  .or({ text: name, 'within?': scope, '+': 'reject' })
  .or({ testId: 'string>0', '+': 'reject' })

const field = type({ testId: /\S/, '+': 'reject' }).or({ textbox: /\S/, '+': 'reject' })
const step = type({ tap: target, '+': 'reject' })
  .or({ wait: target, '+': 'reject' })
  .or({ waitForAbsence: target, '+': 'reject' })
  .or({ command: 'string>0', '+': 'reject' })
  .or({ fill: field, input: /^[a-zA-Z][\w-]*$/, '+': 'reject' })

const recipe = type({
  title: 'string>0',
  open: /^\/(?![\/\\])/,
  kind: "'shot' | 'video'",
  'scenario?': 'string>0',
  'command?': 'string>0',
  'ready?': target,
  'play?': step.array(),
  '+': 'reject',
})

const identifier = /^[a-zA-Z][\w-]*$/

/** One visible dialog or region identified by its exact accessible name. */
export type GalleryScope = typeof scope.infer

/**
 * An exact accessible button name, visible text or test ID. Use within to limit
 * text or button matches to descendants of one named dialog or region.
 * A button's existing region hint cannot be combined with within.
 */
export type GalleryTarget = typeof target.infer

/** Ordered action. A fill references a fixture input by name. Never include its value. */
export type GalleryStep = typeof step.infer

/** One route and its ordered interactions. Use ready for the initial state and a final wait for the result. */
export type GalleryRecipe = Omit<typeof recipe.infer, 'scenario'> & { scenario?: Scenario | string }

/** Validated catalog entry with a serializable scenario ID. */
export type GalleryEntry = typeof recipe.infer & {
  /** Feature namespace. */
  group: string
  /** Stable group and recipe key. */
  id: string
}

/** Group feature-owned recipes under stable IDs independent of their display titles. */
export function gallery(group: string, entries: Record<string, GalleryRecipe>): GalleryEntry[] {
  if (!identifier.test(group)) {
    throw new Error('Invalid gallery group')
  }

  return Object.entries(entries).map(([key, input]) => {
    // Only the app runs scenario setup. The catalog carries a stable ID.
    const { scenario, ...fields } = input
    const entry: typeof recipe.infer = fields

    if (scenario !== undefined) {
      entry.scenario = typeof scenario === 'string' ? scenario : scenario.id
    }

    const id = group + '.' + key

    if (!identifier.test(key) || !recipe.allows(entry)) {
      throw new Error('Invalid gallery recipe ' + id)
    }

    return { ...entry, group, id }
  })
}

/** Expand checkpoints in declaration order. Each shot includes all actions through its own checkpoint. */
export function journey(
  group: string,
  start: Omit<GalleryRecipe, 'kind' | 'title' | 'play'>,
  checkpoints: Record<string, { title?: string; play?: readonly GalleryStep[] }>,
): GalleryEntry[] {
  const play: GalleryStep[] = []

  return Object.entries(checkpoints).flatMap(([key, shot]) => {
    play.push(...(shot.play ?? []))
    return gallery(group, {
      [key]: { ...start, kind: 'shot', title: shot.title ?? key, play: [...play] },
    })
  })
}

type Result = void | Promise<void>

/** App-owned session and locator bindings for a single run. */
export interface GalleryDriver {
  /** Activate the scenario if present, then navigate to the route. */
  open(entry: GalleryEntry): Result
  /** Tap one control. */
  tap(target: GalleryTarget): Result
  /** Wait for a visible target. */
  wait(target: GalleryTarget): Result
  /** Wait for zero visible matches. Reject on timeout or unsupported scope. A requested scope must resolve uniquely. */
  waitForAbsence?(target: GalleryTarget): Result
  /** Resolve the named fixture input privately and replace the field contents. */
  fill?(target: typeof field.infer, input: string): Result
  /** Invoke a setup or interaction command. */
  command?(name: string): Result
  /** Called after each completed recipe, before further actions or cleanup. */
  checkpoint?(entry: GalleryEntry): Result
  /** Release the session even if opening or an interaction fails. */
  close?(): Result
}

function selectBatch(entries: GalleryEntry | readonly GalleryEntry[], through?: string) {
  const shots = 'id' in entries ? [entries] : entries
  const end =
    through === undefined ? shots.length - 1 : shots.findIndex((item) => item.id === through)

  if (end < 0) {
    throw Error('Missing gallery checkpoint')
  }

  const first = shots[0]
  const batch = shots.slice(0, end + 1)
  const seen = new Set<string>()
  let previous: GalleryStep[] = []

  for (const shot of batch) {
    const play = shot.play ?? []

    if (
      seen.has(shot.id) ||
      shot.group !== first.group ||
      shot.open !== first.open ||
      shot.scenario !== first.scenario ||
      shot.command !== first.command ||
      (batch.length > 1 && shot.kind !== 'shot') ||
      JSON.stringify(shot.ready) !== JSON.stringify(first.ready) ||
      JSON.stringify(play.slice(0, previous.length)) !== JSON.stringify(previous)
    ) {
      throw Error('Expected cumulative gallery shots')
    }

    seen.add(shot.id)
    previous = play
  }

  return batch
}

/** Replay one entry or a cumulative shot sequence through an optional full ID. */
export async function runGallery(
  entries: GalleryEntry | readonly GalleryEntry[],
  driver: GalleryDriver,
  through?: string,
): Promise<void> {
  const batch = selectBatch(entries, through)
  const first = batch[0]
  function command(name: string) {
    if (!driver.command) {
      throw Error('Missing gallery command handler')
    }

    return driver.command(name)
  }

  let failure: { error: unknown } | undefined

  try {
    await driver.open(first)
    if (first.command) {
      await command(first.command)
    }

    if (first.ready) {
      await driver.wait(first.ready)
    }

    let completed = 0

    for (const shot of batch) {
      for (const action of (shot.play ?? []).slice(completed)) {
        // A deserialized catalog may contain steps this runner doesn't understand.
        if (!step.allows(action)) {
          throw Error('Invalid gallery step at ' + shot.id)
        }

        if ('tap' in action) {
          await driver.tap(action.tap)
        } else if ('wait' in action) {
          await driver.wait(action.wait)
        } else if ('waitForAbsence' in action) {
          if (!driver.waitForAbsence) {
            throw Error('Missing gallery waitForAbsence handler at ' + shot.id)
          }

          await driver.waitForAbsence(action.waitForAbsence)
        } else if ('command' in action) {
          await command(action.command)
        } else {
          if (!driver.fill) {
            throw Error('Missing gallery fill handler')
          }

          try {
            await driver.fill(action.fill, action.input)
          } catch {
            // Locator errors can contain the entered text.
            throw Error('Gallery fill failed at ' + shot.id)
          }
        }

        completed++
      }

      await driver.checkpoint?.(shot)
    }
  } catch (error) {
    failure = { error }
    throw error
  } finally {
    try {
      await driver.close?.()
    } catch (cleanup) {
      if (failure) {
        throw new AggregateError([failure.error, cleanup], 'Gallery replay and cleanup failed')
      }

      throw cleanup
    }
  }
}
