---
hype: 50
---

### Add scoped in-app shortcuts

`onyxia/shortcuts` provides headless combo and sequence matching, contextual scopes, recording, remapping, validation, and explain traces. One commands remain the place for ordinary app actions and menu shortcuts; advanced bindings can call One command actions. Native One apps forward focused element keyboard events to the runtime, while browser targets can attach listeners directly. OS-wide registration stays in `onyxia/global-shortcuts`.

```tsx
import { useCommandAction } from 'one'
import { useEffect } from 'react'
import type { ShortcutRuntime } from 'onyxia/shortcuts'

export function ProjectBindings({ shortcuts }: { shortcuts: ShortcutRuntime }) {
  const runCommand = useCommandAction()
  useEffect(() => {
    const binding = shortcuts.bind({ sequence: 'g p', handler: () => runCommand('projects.open') })
    return () => binding.dispose()
  }, [shortcuts, runCommand])
  return null
}
```

See the [shortcuts usage guide](../src/shortcuts/README.md) for event forwarding, lifecycle cleanup, and platform behavior.

#### Limitations

- Native apps must forward focused element keyboard events; One does not provide a shared app-level native key stream. iOS and Android delivery must be supplied by the app.
- This module does not register OS-wide shortcuts, and app code cannot intercept OS-reserved shortcuts.
