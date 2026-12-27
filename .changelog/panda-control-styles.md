---
hype: 38
---

### Keep Panda controls legible across themes

Checked boxes and switches use a contrasting foreground in dark mode. Rich text uses the same inset on web and native, and macOS no longer paints two copies of the text. Color sliders show the full track, and the command palette recipe supplies a backdrop and panel even when the built-in styles are disabled.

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

See the [Panda CSS guide](../src/pandacss/README.md) for setup.

#### Limitations

On macOS, the [native transform issue](https://github.com/onejs/one/issues/1673) can still shift slider thumbs along the track.
