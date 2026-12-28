---
hype: 56
---

### Reopen drafts after pending writes

[Form drafts](../src/valtio/form/README.md) wait for previous writes on the same storage object and key. Explicitly cleared top-level fields reach the decoder as `undefined`. Use `flush()` before leaving the editor. **Compatibility change** — `clear()` now rejects when removal fails.

```ts
import type { FormDraftPersistence } from 'onyxia/valtio/form'

async function leave(draft: FormDraftPersistence, submitted: boolean) {
  if (submitted) await draft.clear()
  else await draft.flush()
  draft.dispose()
}
```
