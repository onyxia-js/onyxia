---
hype: 48
---

### Tune two coordinates with an XY pad

Use `XYPad` in your app to edit offsets and positions by dragging, using the arrow keys, or entering exact values. Register an XY tweak to use the pad in DevTools and reset both coordinates together.

```tsx
import { useTweak } from 'onyxia/tweaks'

export function OffsetLabel() {
  const axis = { min: -24, max: 24, step: 1 }
  const { x, y } = useTweak({ x: 0, y: 0 }, {
    name: 'Label offset',
    input: { type: 'xy', xAxis: axis, yAxis: axis },
  })

  return <span style={{ position: 'relative', left: x, top: y }}>Label</span>
}
```

See the [XY pad guide](src/controls/README.md#xy-pad) for the standalone control and custom rendering.
