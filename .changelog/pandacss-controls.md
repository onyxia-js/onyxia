---
hype: 60
---

### Panda CSS recipes for Onyxia controls

The Panda preset defines Onyxia spacing, sizing, typography, radius, and light/dark semantic color tokens, plus recipes across the controls and styled widgets. Bind a single-root recipe with `createControl`, a named-part recipe with `createSlotControl`, or use the specialized Button and Select factories. Apps can replace theme tokens and recipe defaults, add variant axes, or define new variants. Editors, sliders, charts, crop editors, and video seek controls expose typed class hooks for instance styling. The built-in secondary and destructive Button variants now apply their colors directly. Select uses a custom sheet on small touch screens and an anchored popup elsewhere.

Compatibility: `onyxiaSlider` is now a slot recipe and must be bound with `createSlotControl` instead of `createControl`.

```tsx
import { TextInput } from 'onyxia/controls'
import {
  createControl,
  createSelect,
  createSlotControl,
} from 'onyxia/pandacss'
import {
  onyxiaSelect,
  onyxiaSlider,
  onyxiaTextInput,
} from '../styled-system/recipes/index.mjs'
import { Slider } from 'onyxia/controls'

const ProjectInput = createControl(TextInput, onyxiaTextInput)
const Select = createSelect(onyxiaSelect)
const VolumeSlider = createSlotControl(Slider, onyxiaSlider)

export function Preferences() {
  return (
    <>
      <ProjectInput label="Project" variants={{ size: 'lg' }} />
      <VolumeSlider
        label="Volume"
        defaultValue={50}
        variants={{ size: 'lg' }}
      />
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

See the [Panda CSS guide](../src/pandacss/README.md) for setup, token paths, recipe names, and part customization.

#### Limitations

- This API is experimental and requires Panda CSS 2 plus the `@ui-sdk/core` and `@ui-sdk/react` peer packages.
- Select uses Onyxia-rendered sheets or popovers rather than the operating system's picker or action sheet.
