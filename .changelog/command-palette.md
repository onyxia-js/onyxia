---
hype: 70
---

### Run commands from a searchable palette

Open a searchable dialog from a button or keyboard shortcut, and run app actions without leaving the current screen.

```tsx
import { CommandPalette } from 'onyxia/actions/palette'

export function ProjectCommands({ openSettings }: { openSettings: () => void }) {
  return (
    <CommandPalette
      shortcut="mod+k"
      commands={[{ value: 'settings', label: 'Open settings', run: openSettings }]}
    />
  )
}
```

See the [command palette usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/actions/palette/README.md).
