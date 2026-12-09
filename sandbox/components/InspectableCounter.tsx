import type { CubicBezier, XYPoint } from 'onyxia/controls'

export function InspectableCounter({ count }: { count: number; step: number; offset: XYPoint; easing: CubicBezier }) {
  return <p data-testid="api-count">Count {count}</p>
}
