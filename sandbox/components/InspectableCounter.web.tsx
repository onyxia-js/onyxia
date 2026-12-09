import type { CubicBezier, XYPoint } from 'onyxia/controls'
import { useDevtoolsElement } from 'onyxia/devtools/bridge/web'

export function InspectableCounter({ count, step, offset, easing }: { count: number; step: number; offset: XYPoint; easing: CubicBezier }) {
  const ref = useDevtoolsElement({
    name: 'Counter',
    props: { count, step, offset, easing },
    tweakIds: ['demo.counter.step', 'demo.counter.accent', 'demo.counter.emphasis', 'demo.counter.offset', 'demo.counter.easing'],
  })

  return <p ref={ref} data-testid="api-count">Count {count}</p>
}
