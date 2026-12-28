---
hype: 42
---

### Keep completed transfers after connection teardown

[Iroh](../src/iroh/README.md) now preserves received attachments if the connection reports a failure after the final acknowledgement stream closes.

```ts
import { transferFile, type TransferConnection } from 'onyxia/iroh'

async function receive(connection: TransferConnection, secret: string) {
  return transferFile(connection, {
    side: 'host', secret, maxBytes: 1024,
    accept: (offer) => offer.name === 'notes.txt',
  })
}
```
