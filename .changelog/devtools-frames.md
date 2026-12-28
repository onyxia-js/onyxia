---
hype: 20
---

### Keep DevTools connected with multilingual inspector data

The [DevTools bridge](../devtools/src/bridge/README.md) now skips optional inspection data that exceeds the UTF-8 frame budget. The protocol checks the same byte limit as the relay.

```ts
import { encodeFrame } from '@onyxia-js/devtools/protocol'

const message = '例'.repeat(90_000)
try {
  encodeFrame('outcome', { requestId: 'demo', outcome: { ok: false, message } })
} catch {
  console.log('Shorten the message before sending it.')
}
```
