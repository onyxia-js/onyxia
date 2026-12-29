---
hype: 38
---

### Keep Panda controls legible across themes

In dark mode, checkboxes and switches now use a contrasting foreground when checked. Color sliders show the full track, and the command palette recipe supplies a backdrop and panel even with `unstyled` enabled.

Rich text now has the same inset on web and native. On macOS, the editor no longer draws the text twice.

```tsx
import { CommandPalette } from 'onyxia/app-commands/palette'
import { RichTextEditor } from 'onyxia/richtext'
import { CheckboxInput, ColorPicker, ColorSlider, Switch } from 'onyxia/controls'
import {
  onyxiaCheckboxInput,
  onyxiaColorSlider,
  onyxiaCommandPalette,
  onyxiaSwitch,
  onyxiaRichTextEditor,
} from '../styled-system/recipes/index.mjs'

function Appearance({ reset }: { reset: () => void }) {
  return (
    <>
      <CheckboxInput label="Show labels" defaultChecked className={onyxiaCheckboxInput()} />
      <RichTextEditor label="Notes" className={onyxiaRichTextEditor()} defaultHTML="<p>Draft</p>" />
      <Switch label="Preview" defaultChecked className={onyxiaSwitch()} />
      <ColorPicker label="Accent" defaultValue="#397cc9">
        <ColorSlider channel="hue" className={onyxiaColorSlider()} />
      </ColorPicker>
      <CommandPalette
        unstyled
        classNames={onyxiaCommandPalette()}
        commands={[{ value: 'reset', label: 'Reset appearance', run: reset }]}
      />
    </>
  )
}
```

See the [Panda CSS guide](https://github.com/onyxia-js/onyxia/blob/main/src/pandacss/README.md) for setup.
