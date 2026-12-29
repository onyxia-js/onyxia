---
hype: 20
---

### Catch asynchronous global shortcut failures

[Global shortcuts](../src/global-shortcuts/README.md) now send rejected handler promises to `onError` alongside synchronous errors.

```ts
import { createGlobalShortcuts } from 'onyxia/global-shortcuts'

async function bindSearch(openSearch: () => Promise<void>) {
  const shortcuts = createGlobalShortcuts({ onError: console.error })
  const result = await shortcuts.register({
    id: 'search', accelerator: 'Mod+Shift+Space', onPress: openSearch,
  })
  return { shortcuts, result }
}
```
