export function InspectableCounter({ count }: { count: number; step: number }) {
  return <p data-testid="api-count">Count {count}</p>
}
