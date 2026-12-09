import type { XYPoint } from 'onyxia/controls'
import { useDevtoolsElement } from 'onyxia/devtools/bridge/web'

export function InspectableCounter({ count, step, offset }: { count: number; step: number; offset: XYPoint }) {
  const ref = useDevtoolsElement({
    name: 'Counter',
    props: { count, step, offset },
    tweakIds: ['demo.counter.step', 'demo.counter.accent', 'demo.counter.emphasis', 'demo.counter.offset'],
  })

  return <p ref={ref} data-testid="api-count">Count {count}</p>
}
