import { type } from 'arktype'

/** CSS cubic Bézier handles, in the order x1, y1, x2, y2. */
export type CubicBezier = readonly [x1: number, y1: number, x2: number, y2: number]

const cubicBezier = type(['0 <= number <= 1', 'number', '0 <= number <= 1', 'number'])

export function isCubicBezier(value: unknown): value is CubicBezier {
  return cubicBezier.allows(value)
}

export function sameCubicBezier(a: CubicBezier, b: CubicBezier) {
  return a.every((coordinate, index) => coordinate === b[index])
}

/** Format a cubic Bézier as a CSS timing function for animations and transitions. */
export function formatCubicBezier(curve: CubicBezier): string {
  return `cubic-bezier(${curve.join(', ')})`
}
