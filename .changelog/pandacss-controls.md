---
hype: 60
---

### Panda CSS Button and Select

Use Gluestack-inspired defaults for Button and Onyxia's Select with your app's Panda setup. Extend the built-in variants in Panda config or pass CSS classes to individual controls and Select parts.

```tsx
import { createButton, createSelect } from 'onyxia/pandacss'
import { onyxiaButton, onyxiaSelect } from '../styled-system/recipes/index.mjs'

const Button = createButton(onyxiaButton)
const Select = createSelect(onyxiaSelect)

export function Preferences() {
  return (
    <>
      <Select
        label="Theme"
        variants={{ variant: 'rounded' }}
        options={[{ value: 'system', label: 'System' }]}
      />
      <Button variants={{ variant: 'outline' }}>Save</Button>
    </>
  )
}
```

See the [Panda CSS guide](../src/pandacss/README.md) for setup and customization.
