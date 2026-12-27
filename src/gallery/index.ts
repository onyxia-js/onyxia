import { type } from 'arktype'
import type { Scenario } from 'onyxia/scenarios/index.js'

const name = type(/\S/)
const scope = type({ dialog: name, '+': 'reject' }).or({ region: name, '+': 'reject' })
const target = type({ button: name, 'within?': scope, '+': 'reject' })
  .or({ button: name, region: name, '+': 'reject' })
  .or({ text: name, 'within?': scope, '+': 'reject' })
  .or({ testId: 'string>0', '+': 'reject' })

const step = type({ tap: target, '+': 'reject' })
  .or({ wait: target, '+': 'reject' })
  .or({ command: 'string>0', '+': 'reject' })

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

/** One route and its ordered interactions. Use ready for the initial state and a final wait for the result. */
export type GalleryRecipe = Omit<typeof recipe.infer, 'scenario'> & { scenario?: Scenario | string }

/** Group feature-owned recipes under stable IDs independent of their display titles. */
export function gallery(group: string, entries: Record<string, GalleryRecipe>) {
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
