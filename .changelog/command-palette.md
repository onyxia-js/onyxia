---
hype: 70
---

### Run commands from a searchable palette

Open a searchable dialog from a button or keyboard shortcut, and run app actions without leaving the current screen.

The module has moved to `onyxia/commands` and the palette to `onyxia/commands/palette`. Update imports from `onyxia/actions` and `onyxia/actions/palette`. Existing function names such as `registerAction` and `runAction` still apply.

```tsx
import { CommandPalette } from 'onyxia/commands/palette'

export function ProjectCommands({ openSettings }: { openSettings: () => void }) {
  return (
    <CommandPalette
      shortcut="mod+k"
      commands={[{ value: 'settings', label: 'Open settings', run: openSettings }]}
    />
  )
}
```

See the [command palette usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/commands/palette/README.md).
