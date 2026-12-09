import type { XYPoint } from 'onyxia/controls'

export function InspectableCounter({ count }: { count: number; step: number; offset: XYPoint }) {
  return <p data-testid="api-count">Count {count}</p>
}
