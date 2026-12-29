---
hype: 56
---

### Reopen a form draft without losing recent edits

Reopening a [form draft](https://github.com/onyxia-js/onyxia/blob/main/src/valtio/form/README.md#restore-selected-draft-fields) with the same storage object and key now waits for pending writes. Touching a field during restore preserves its saved value until you edit it or clear the draft. Expiry cleanup leaves newer saves intact. The decoder now receives `undefined` for explicitly cleared fields, including nested properties and array entries.

**Compatibility change** — `clear()` now rejects if removal fails. Await `clear()` after submission or `flush()` before leaving with unsaved edits. If either fails, keep the editor open so the user can retry.

```ts
import type { FormDraftPersistence } from 'onyxia/valtio/form'

async function leave(draft: FormDraftPersistence, submitted: boolean) {
  if (submitted) await draft.clear()
  else await draft.flush()
  draft.dispose()
}
```
