---
hype: 28
---

### Keep single-line inputs at their intended height

Single-line inputs now use the configured control height even when the native editor has a larger intrinsic size. The Panda text input recipe applies height, padding and typography directly. Field descriptions and errors follow the field gap without extra paragraph margins.

```tsx
import { Field, TextInput } from 'onyxia/controls'
import { Input } from 'one/ui'
import { onyxiaTextInput } from '../styled-system/recipes/index.mjs'

function Project() {
  return (
    <>
      <Field label="Project" description="Visible to your team">
        <Input className={onyxiaTextInput()} />
      </Field>
      <TextInput label="Owner" className={onyxiaTextInput({ size: 'sm' })} />
    </>
  )
}
```

See the [Panda CSS guide](../src/pandacss/README.md) for setup.

#### Limitations

The macOS editor adds a small internal text inset. On iOS the system `Input` can use its own font size.
