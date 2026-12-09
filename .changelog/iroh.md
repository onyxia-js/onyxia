---
hype: 62
---

### Send an attachment to a nearby device

The experimental `onyxia/iroh` adapter streams one file over an Iroh connection after the recipient approves it. The One web sandbox shows how to display a one-time QR invite on desktop and transfer a file in either direction.

```ts
import { transferFile, type TransferConnection } from 'onyxia/iroh'
import type { Attachment } from 'onyxia/files'

export function send(connection: TransferConnection, attachment: Attachment, secret: string) {
  return transferFile(connection, { side: 'host', attachment, secret, maxBytes: 20 * 1024 * 1024 })
}
```

See the [Iroh usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/iroh/README.md) for setup and receiver approval.
