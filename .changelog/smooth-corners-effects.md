---
hype: 45
---

### Shape-following borders and shadows for SmoothCorners

Draw inside, centered, and outside strokes that follow the same smooth curve as the clipped content when it resizes. Use solid colors or gradients, choose solid, dashed, or dotted strokes, and layer inset or drop shadows.

```tsx
import { SmoothCorners } from 'onyxia/smooth-corners'

function SelectedCard() {
  return (
    <SmoothCorners
      corners={{ radius: 24 }}
      borders={{ outer: { width: 2, color: '#4f46e5' } }}
      shadows={{ outer: { color: '#334155', offsetY: 4, blur: 6, opacity: 0.2 } }}
      frameStyle={{ margin: 12 }}
      style={{ padding: 16 }}
    >
      Selected
    </SmoothCorners>
  )
}
```

See the [SmoothCorners usage guide](../src/smooth-corners/README.md) for configuring effects and styling their frame.
