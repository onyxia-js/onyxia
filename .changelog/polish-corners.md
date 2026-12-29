---
hype: 69
---

### Set smooth corners across Onyxia

Choose a curve once for rounded controls, Panda buttons and surfaces. Apps using ordinary corners can now import `Surface` without bundling Lisse.

**Compatibility change** — If you used `Surface smooth` or `surface.smoothing`, pass the result of `SmoothCorners.configure()` to the `corners` prop on `PolishProvider` to keep smoothing enabled.

```tsx
import { TextInput } from 'onyxia/controls'
import { createButton } from 'onyxia/pandacss'
import { PolishProvider, Surface } from 'onyxia/polish'
import { SmoothCorners } from 'onyxia/smooth-corners'

const Button = createButton('save-button')
const corners = SmoothCorners.configure({ smoothing: 0.6 })

function Profile() {
  return (
    <PolishProvider corners={corners}>
      <Surface radius={16} padding={12}>
        <TextInput label="Name" />
        <Button style={{ borderRadius: 6 }}>Save</Button>
      </Surface>
    </PolishProvider>
  )
}
```

See [corner defaults](https://github.com/onyxia-js/onyxia/blob/main/src/polish/README.md#set-corner-defaults) for nested overrides.

#### Limitations

- Circles, pills and app-rendered markup keep their existing shapes.
- Smooth clipping requires a measured size and can hide overflow.
