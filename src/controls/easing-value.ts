/** CSS cubic Bézier handles, in the order x1, y1, x2, y2. */
export type CubicBezier = readonly [
  x1: number,
  y1: number,
  x2: number,
  y2: number,
]

export function isCubicBezier(value: unknown): value is CubicBezier {
  if (!Array.isArray(value) || value.length !== 4) {
    return false
  }

  const [x1, y1, x2, y2] = value

  return (
    Number.isFinite(x1) &&
    Number.isFinite(y1) &&
    Number.isFinite(x2) &&
    Number.isFinite(y2) &&
    x1 >= 0 &&
    x1 <= 1 &&
    x2 >= 0 &&
    x2 <= 1
  )
}

export function sameCubicBezier(a: CubicBezier, b: CubicBezier) {
  return a.every((coordinate, index) => coordinate === b[index])
}

/** Format a cubic Bézier as a CSS timing function for animations and transitions. */
export function formatCubicBezier(curve: CubicBezier): string {
  return `cubic-bezier(${curve.join(', ')})`
}
