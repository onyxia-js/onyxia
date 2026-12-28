---
hype: 20
---

### Identify web shortcut support

[Global shortcut](../src/global-shortcuts/README.md) availability now identifies the web host in packaged One apps.

```ts
import { getGlobalShortcutSupport } from 'onyxia/global-shortcuts'

const support = await getGlobalShortcutSupport()
console.log(support.platform, support.supported) // web, false
```

#### Limitations

Browsers cannot register OS-wide shortcuts.
