import { type } from 'arktype'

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

const xyAxis = type({ min: 'number', max: 'number', 'step?': 'number > 0 | undefined' }).narrow(
  ({ min, max }) => max > min && Number.isFinite(max - min),
)

const xyPoint = type({ x: 'number', y: 'number' }).narrow(
  (point) =>
    Object.keys(point).length === 2 && Object.hasOwn(point, 'x') && Object.hasOwn(point, 'y'),
)

export function isXYAxis(value: unknown): value is XYAxis {
  return typeof value === 'object' && xyAxis.allows(value)
}

export function isXYPoint(value: unknown): value is XYPoint {
  return typeof value === 'object' && xyPoint.allows(value)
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

  return Number.isFinite(snapped) ? clampAxis(Number(snapped.toPrecision(15)), axis) : value
}
