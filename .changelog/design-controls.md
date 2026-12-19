---
hype: 72
---

### Edit artwork and animations

Link width and height, adjust rotation, and export a gradient as CSS with the [artwork controls](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#edit-artwork-properties).

```tsx
import { AngleInput, GradientPicker, VectorInput, formatGradient } from 'onyxia/controls'

function Artwork() {
  return (
    <>
      <VectorInput label="Size" defaultValue={[120, 80]} min={0} linked unit="px" />
      <AngleInput label="Rotation" defaultValue={45} />
      <GradientPicker label="Fill" onValueChange={fill => console.log(formatGradient(fill))} />
    </>
  )
}
```

Drag both ends of a range together, loop playback, or edit an SVG path with the [animation controls](https://github.com/onyxia-js/onyxia/blob/main/src/controls/README.md#tune-animation-and-artwork).

```tsx
import { PathEditor, ProgressEditor, Slider } from 'onyxia/controls'

function AnimationTools() {
  return (
    <>
      <Slider label="Window" defaultValue={[20, 80]} min={0} max={100} dragRange />
      <ProgressEditor label="Travel" duration={2} loop onValueChange={console.log} />
      <PathEditor label="Trail" defaultValue="M 10 100 C 60 100 180 30 260 30" onValueChange={console.log} />
    </>
  )
}
```

#### Limitations

- Paths must start with one absolute move and contain only open cubic Bézier segments.
- Gradient stops must use hex, RGB, HSL, or `transparent` and appear in ascending order by offset.
