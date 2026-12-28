import { type } from 'arktype'

/** Physical parameters for a spring with unit mass and zero initial velocity. */
export type SpringParameters = Readonly<{
  /** Positive stiffness from 1 to 1000. */
  stiffness: number
  /** Damping from 0 to 100. Zero damping keeps oscillating. */
  damping: number
}>

export const springBounds = {
  stiffness: { min: 1, max: 1000 },
  damping: { min: 0, max: 100 },
} as const

export const springParameters = type({
  stiffness: `${springBounds.stiffness.min} <= number <= ${springBounds.stiffness.max}`,
  damping: `${springBounds.damping.min} <= number <= ${springBounds.damping.max}`,
}).narrow(
  (value) =>
    typeof value === 'object' &&
    Object.keys(value).length === 2 &&
    Object.hasOwn(value, 'stiffness') &&
    Object.hasOwn(value, 'damping'),
)

export function sameSpringParameters(a: SpringParameters, b: SpringParameters) {
  return a.stiffness === b.stiffness && a.damping === b.damping
}
