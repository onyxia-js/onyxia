---
hype: 20
---

### Keep DevTools connected when inspection data is too large

The [DevTools bridge](https://github.com/onyxia-js/onyxia/blob/main/devtools/src/bridge/README.md) now skips optional inspection data that would exceed the relay’s message size limit. `encodeFrame()` checks the size in UTF-8 bytes, so a message can exceed the limit even when its character count looks safe.

```ts
import { encodeFrame } from '@onyxia-js/devtools/protocol'

const message = '例'.repeat(90_000)
try {
  encodeFrame('outcome', { requestId: 'demo', outcome: { ok: false, message } })
} catch {
  console.log('Shorten the message before sending it.')
}
```
