---
hype: 40
---

### Strip descriptive app command metadata from production bundles

Add the opt-in Bun plugin to drop static descriptions, effect disclosures, readiness notes, retry hints, and field help from production bundles. Command handlers, dispatch rules, and validation still run.

```ts
import { productionAppCommands } from 'onyxia/app-commands/bun'

export default { bun: { plugins: [productionAppCommands()] } }
```

**Breaking change:** Migrate `onyxia/commands` and `onyxia/commands/palette` imports to `onyxia/app-commands` and `onyxia/app-commands/palette`. Rename the action APIs and types to use `AppCommand`, for example `registerAction` becomes `registerAppCommand` and `runAction` becomes `runAppCommand`. Effect API names are unchanged.

See the [app commands usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/README.md) and [Bun plugin setup](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/bun/README.md).

### Compose and style a command palette

Build a custom command palette with headless dialog and search parts, or style its named parts with the Panda slot recipe.

```tsx
import { CommandPalette } from 'onyxia/app-commands/palette'

export function ProjectCommands() {
  return <CommandPalette classNames={{ input: 'search' }} commands={[{ value: 'refresh', label: 'Refresh', run: () => console.log('refresh') }]} />
}
```

See the [palette guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/palette/README.md). The Panda `onyxiaCommandPalette` recipe is now a slot recipe. Bind it with `createSlotControl`.

#### Limitations

The plugin transforms direct calls with inline object declarations and static metadata. Code that relies on descriptive metadata at runtime should omit the plugin.
