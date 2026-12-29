---
hype: 42
---

### Keep received files if the connection fails after acknowledgement

[Iroh](https://github.com/onyxia-js/onyxia/blob/main/src/iroh/README.md) now treats a transfer as complete once the final acknowledgement stream closes. A later connection error no longer discards the attachment.

```ts
import { transferFile, type TransferConnection } from 'onyxia/iroh'

async function receive(connection: TransferConnection, secret: string) {
  return transferFile(connection, {
    side: 'host', secret, maxBytes: 1024,
    accept: (offer) => offer.name === 'notes.txt',
  })
}
```
