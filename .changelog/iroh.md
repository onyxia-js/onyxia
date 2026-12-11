---
hype: 62
---

### Stream Iroh transfers and scan invites on mobile

The One sandbox supports file transfers on native targets, with an in-app QR scanner on mobile. Recipients can approve an Iroh file transfer for immediate stream consumption. The One web sandbox demonstrates playback of a fragmented MP4 while it arrives.

```ts
import { transferFile, type FileOffer, type TransferConnection } from 'onyxia/iroh'

export function receiveStream(
  connection: TransferConnection,
  secret: string,
  approve: (offer: FileOffer) => Promise<boolean>,
  destination: WritableStream<Uint8Array>,
  signal: AbortSignal,
) {
  return transferFile(connection, {
    side: 'guest',
    secret,
    signal,
    maxBytes: 20 * 1024 * 1024,
    async accept(offer) {
      if (!(await approve(offer))) {
        return false
      }
      return { consume: (source) => source.pipeTo(destination, { signal }) }
    },
  })
}
```

See the [Iroh usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/iroh/README.md) for setup and receiver approval.

#### Limitations

- Each transfer uses a dedicated connection for one file, and both peers must use the same invite secret. Set `maxBytes` to bound accepted file size.
- Live video preview depends on browser or device codec support.
