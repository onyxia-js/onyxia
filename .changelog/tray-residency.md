---
hype: 15
---

### Retry `release()` on macOS tray apps

Concurrent calls to `release()` on the same [tray residency hold](https://github.com/onyxia-js/onyxia/blob/main/src/tray/README.md) share one request. If it fails, call `release()` again to retry.

```ts
import { keepAppResident } from 'onyxia/tray'

const hold = await keepAppResident()
await hold.release().catch(() => hold.release())
```
