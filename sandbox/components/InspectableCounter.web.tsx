import { useDevtoolsElement } from 'onyxia/devtools/bridge/web'

export function InspectableCounter({ count, step }: { count: number; step: number }) {
  const ref = useDevtoolsElement({
    name: 'Counter',
    props: { count, step },
    tweakIds: ['demo.counter.step', 'demo.counter.accent', 'demo.counter.emphasis'],
  })

  return <p ref={ref} data-testid="api-count">Count {count}</p>
}
