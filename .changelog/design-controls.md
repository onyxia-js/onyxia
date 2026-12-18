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

Drag a range, play a progress value, roll a seed, monitor a metric, edit an SVG curve or load a CSS gradient.

```tsx
import { GradientPicker, Monitor, PathEditor, ProgressEditor, SeedInput, Slider, parseGradient } from 'onyxia/controls'

function AnimationTools({ readTime }: { readTime: () => number }) {
  return (
    <>
      <Slider label="Window" defaultValue={[20, 80]} min={0} max={100} dragRange />
      <ProgressEditor label="Travel" duration={2} loop onValueChange={console.log} />
      <SeedInput label="Pattern" min={1} max={100} onValueChange={console.log} />
      <Monitor label="Time" read={readTime} unit="s" />
      <PathEditor label="Trail" defaultValue="M 10 100 C 60 100 180 30 260 30" onValueChange={console.log} />
      <GradientPicker label="Sky" defaultValue={parseGradient('linear-gradient(to right, #125, #fea)')} />
    </>
  )
}
```

Build custom numeric fields with shared validation or bind the [Panda slot recipes](../src/pandacss/README.md#style-artwork-and-animation-controls) to style built-in editors.

```tsx
import { AngleInput, useCoordinateField } from 'onyxia/controls'
import { createSlotControl } from 'onyxia/pandacss'
import { onyxiaAngleInput } from '../styled-system/recipes/index.mjs'

const Rotation = createSlotControl(AngleInput, onyxiaAngleInput)

function Transform({ value, commit }: { value: number; commit: (n: number) => void }) {
  const field = useCoordinateField({ value, commit })
  return (
    <>
      <input aria-label="Scale" {...field.inputProps} />
      <Rotation label="Angle" variants={{ size: 'sm' }} classNames={{ dial: 'dial' }} />
    </>
  )
}
```

See the [controls guide](../src/controls/README.md#edit-artwork-properties) for custom rendering.

#### Limitations

Paths support one absolute move and open cubic segments. Use hex, RGB, HSL or transparent gradient stops with ascending offsets. Set `active={false}` on a hidden monitor to pause sampling.
