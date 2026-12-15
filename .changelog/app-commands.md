---
hype: 40
---

### Choose which registered commands appear in the palette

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

See the [command palette guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/palette/README.md).

#### Limitations

The hook skips commands that require input without defaults.
