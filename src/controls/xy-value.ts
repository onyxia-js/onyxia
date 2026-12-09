/** A pair of finite coordinates. */
export type XYPoint = Readonly<{
  /** Horizontal coordinate. */
  x: number
  /** Vertical coordinate. */
  y: number
}>

/** Bounds and optional gesture increment for one coordinate. */
export type XYAxis = {
  /** Inclusive lower bound. */
  min: number
  /** Inclusive upper bound, greater than min. */
  max: number
  /** Positive increment for dragging and arrow keys. */
  step?: number
}

export function isXYAxis(value: unknown): value is XYAxis {
  if (!value || typeof value !== 'object') {
    return false
  }

  const { min, max, step } = value as Partial<XYAxis>

  return (
    typeof min === 'number' &&
    typeof max === 'number' &&
    Number.isFinite(max - min) &&
    max > min &&
    (step === undefined ||
      (typeof step === 'number' && Number.isFinite(step) && step > 0))
  )
}

export function isXYPoint(value: unknown): value is XYPoint {
  if (!value || typeof value !== 'object') {
    return false
  }

  const { x, y } = value as Partial<XYPoint>

  return (
    Object.keys(value).length === 2 &&
    Object.hasOwn(value, 'x') &&
    Object.hasOwn(value, 'y') &&
    Number.isFinite(x) &&
    Number.isFinite(y)
  )
}

export function sameXYPoint(a: XYPoint, b: XYPoint) {
  return a.x === b.x && a.y === b.y
}

export function withinAxis(value: number, { min, max }: XYAxis) {
  return value >= min && value <= max
}

export function clampAxis(value: number, { min, max }: XYAxis) {
  return Math.min(max, Math.max(min, value))
}

export function snapAxis(value: number, axis: XYAxis) {
  if (!axis.step || value <= axis.min || value >= axis.max) {
    return clampAxis(value, axis)
  }

  const tick = Math.round((value - axis.min) / axis.step)
  const snapped = axis.min + tick * axis.step

  return Number.isFinite(snapped)
    ? clampAxis(Number(snapped.toPrecision(15)), axis)
    : value
}
