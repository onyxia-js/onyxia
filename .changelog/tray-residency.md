---
hype: 15
---

### Retry a failed macOS residency release

Concurrent [tray residency](../src/tray/README.md) releases share one operation. If it fails, calling `release()` again retries the same hold.

```ts
import { keepAppResident } from 'onyxia/tray'

const hold = await keepAppResident()
await hold.release().catch(() => hold.release())
```
