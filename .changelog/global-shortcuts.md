---
hype: 45
---

### Register OS-wide shortcuts on macOS

`onyxia/global-shortcuts` adds normalized accelerators, conflict and reserved-key errors, lifecycle cleanup, and typed availability. macOS uses Carbon; Linux, web, iOS, and Android explicitly report unsupported until One exposes the required host APIs.

```ts
import { createGlobalShortcuts } from 'onyxia/global-shortcuts'

function openQuickEntry() {
  console.log('Open quick entry')
}

const shortcuts = createGlobalShortcuts()
const result = await shortcuts.register({
  id: 'quick-entry',
  accelerator: 'Mod+Shift+Space',
  onPress: () => openQuickEntry(),
})
if (!result.ok) console.warn(result.error.message)
```

See the [global shortcuts guide](../src/global-shortcuts/README.md) for platform limits and cleanup.

#### Limitations

- OS-wide registration is currently supported on macOS desktop only; other targets report unsupported.
- Carbon does not display the optional shortcut description. The consuming app must include the package's Swift source in its native build.
