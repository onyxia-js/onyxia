---
hype: 20
---

### Detect the web host when checking global shortcuts

[Global shortcut](https://github.com/onyxia-js/onyxia/blob/main/src/global-shortcuts/README.md) checks in packaged web apps now report `platform: "web"` and `supported: false`.

```ts
import { getGlobalShortcutSupport } from 'onyxia/global-shortcuts'

const support = await getGlobalShortcutSupport()
console.log(support.platform, support.supported) // web, false
```

#### Limitations

Browsers cannot register OS-wide shortcuts.
