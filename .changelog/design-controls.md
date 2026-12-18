---
hype: 72
---

### Edit artwork with numeric, position and gradient controls

Use linked dimensions, bounded counts, rotation and nine-point alignment alongside a gradient editor that outputs CSS through `formatGradient`.

```tsx
import { AngleInput, AnchorPicker, GradientPicker, Stepper, VectorInput, formatGradient } from 'onyxia/controls'

function Artwork() {
  return (
    <>
      <Stepper label="Copies" min={1} max={12} />
      <VectorInput label="Size" defaultValue={[120, 80]} min={0} linked unit="px" />
      <AngleInput label="Rotation" defaultValue={45} />
      <AnchorPicker label="Origin" defaultValue="top right" />
      <GradientPicker label="Fill" onValueChange={fill => console.log(formatGradient(fill))} />
    </>
  )
}
```

See the [controls guide](../src/controls/README.md#edit-artwork-properties) for custom rendering.
