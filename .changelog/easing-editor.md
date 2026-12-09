---
hype: 52
---

### Tune easing curves in your app and DevTools

Drag the cubic Bézier handles, choose a CSS preset, or enter exact values. Replay the motion before applying the timing function. DevTools treats the curve as a single tweak and resets all four coordinates together.

```tsx
import { formatCubicBezier } from 'onyxia/controls'
import { useTweak } from 'onyxia/tweaks'

export function Fade({ opacity }: { opacity: number }) {
  const curve = useTweak([0.25, 0.1, 0.25, 1], { name: 'Fade easing' })

  return (
    <p style={{
      opacity,
      transitionProperty: 'opacity',
      transitionDuration: '350ms',
      transitionTimingFunction: formatCubicBezier(curve),
    }}>
      Preview
    </p>
  )
}
```

See the [easing editor guide](src/controls/README.md#easing-editor) for standalone controls and custom rendering.
