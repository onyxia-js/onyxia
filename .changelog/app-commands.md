---
hype: 40
---

### Let users edit command palette shortcuts

Set `palette: true` to include a registered command in `useAppCommandPalette()`. Pass a shortcut map and change handler to let users record, clear, or reset shortcuts.

```tsx
import { useState } from 'react'
import { registerAppCommand } from 'onyxia/app-commands'
import { CommandPalette, useAppCommandPalette } from 'onyxia/app-commands/palette'

registerAppCommand({
  id: 'clock.show',
  title: 'Log current time',
  palette: true,
  run() {
    console.log(new Date())
  },
})

export function AppPalette() {
  const commands = useAppCommandPalette()
  const [shortcuts, setShortcuts] = useState<Record<string, string | null>>({})
  return (
    <CommandPalette
      commands={commands}
      shortcuts={shortcuts}
      onShortcutsChange={setShortcuts}
    />
  )
}
```

**Breaking change for custom palettes.** Replace `CommandPaletteDialog` and `CommandPaletteSearch` with one `CommandPalette.Root`. Set the opening shortcut on the root and render one item per list callback.

```tsx
import { CommandPalette as Palette, type PaletteCommand } from 'onyxia/app-commands/palette'

function Commands({ commands }: { commands: PaletteCommand[] }) {
  return (
    <Palette.Root commands={commands} shortcut="mod+k">
      <Palette.Trigger>Commands</Palette.Trigger>
      <Palette.Content aria-label="Commands">
        <Palette.Input />
        <Palette.List aria-label="Commands">
          {({ command }) => <Palette.Item command={command}><Palette.Label /></Palette.Item>}
        </Palette.List>
        <Palette.Close>Close</Palette.Close>
      </Palette.Content>
    </Palette.Root>
  )
}
```

See the [command palette guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/palette/README.md).

#### Limitations

- The palette skips registered commands that require input without defaults.
- Recording requires a hardware keyboard and captures one Control or Command combination at a time.
- Save the shortcut map in app preferences to keep edits across launches.
