---
hype: 38
---

### Discover commands that can run after navigation

DevTools and the command palette can offer an action before its screen mounts.

**Compatibility change** — `availability.ready` now means dispatch can start, even if the app needs to navigate first. Read `availability.route` only when `ready` is true. The route is present only when navigation is required.

```ts
import { listAppCommands } from 'onyxia/app-commands'

for (const { title, availability } of listAppCommands()) {
  if (availability.ready) {
    console.log(title, availability.route ? 'Navigate and run' : 'Run')
  } else {
    console.log(title, availability.reason)
  }
}
```

See the [app commands guide](https://github.com/onyxia-js/onyxia/blob/main/src/app-commands/README.md#check-whether-dispatch-can-start).
