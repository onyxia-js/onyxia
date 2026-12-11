---
hype: 60
---

### Panda CSS recipes for Onyxia controls

The Panda preset defines Onyxia spacing, sizing, typography, radius, and light/dark semantic color tokens, plus recipes across the controls and styled widgets. Bind a recipe with `createControl`, or use the specialized Button and Select factories. Apps can replace token values and recipe defaults, add variant axes, or define new variants. Select uses a custom sheet on small touch screens and an anchored popup elsewhere.

```tsx
import { TextInput } from 'onyxia/controls'
import { createControl, createSelect } from 'onyxia/pandacss'
import {
  onyxiaSelect,
  onyxiaTextInput,
} from '../styled-system/recipes/index.mjs'

const ProjectInput = createControl(TextInput, onyxiaTextInput)
const Select = createSelect(onyxiaSelect)

export function Preferences() {
  return (
    <>
      <ProjectInput label="Project" variants={{ size: 'lg' }} />
      <Select
        label="Theme"
        presentation="auto"
        variants={{ variant: 'rounded' }}
        options={[{ value: 'system', label: 'System' }]}
      />
    </>
  )
}
```

See the [Panda CSS guide](../src/pandacss/README.md) for setup, all recipe names, and per-part Select customization.
