---
hype: 55
---

### Tune springs with overshoot and settling readouts

Use `SpringEditor` to tune stiffness and damping with sliders or exact values. DevTools shows the response, measures peak overshoot and 2% settling time, and replays the motion. Resetting a spring tweak restores both values together.

```tsx
import { SpringEditor } from 'onyxia/controls'

export function SpringPreview() {
  return (
    <SpringEditor
      label="Card spring"
      defaultValue={{ stiffness: 170, damping: 18 }}
      onValueChange={(spring) => console.log(spring)}
    />
  )
}
```

See the [spring editor guide](src/controls/README.md#spring-editor) for custom controls and the [DevTools workspace guide](src/devtools/workspace/README.md) for live tweaks.
