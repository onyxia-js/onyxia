---
hype: 40
---

### Compose a command palette and let users edit shortcuts

Set `palette: true` on commands you want to show and pass `useAppCommandPalette()` to the palette. Commands stay discoverable and callable by ID regardless of this setting.

```tsx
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
  return <CommandPalette commands={commands} />
}
```

Use `CommandPalette.Root` and its parts for custom layouts, previews and actions. Pass `shortcuts` and `onShortcutsChange` to let users record, clear and reset bindings. Use `useShortcutEditor()` inside the root to connect your own buttons and display validation feedback.

**Breaking change** for custom palettes. Replace `CommandPaletteDialog` and `CommandPaletteSearch` with a single `CommandPalette.Root`. Move the opening shortcut to the root. The list now renders one command per callback.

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

The registry hook skips commands that require input without defaults. Recording requires a hardware keyboard and captures a single Control or Command combination. Apps own persistence.
