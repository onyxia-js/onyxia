---
hype: 55
---

### Record microphone audio as portable WAV

`onyxia/recorder` captures microphone audio as 16-bit PCM WAV on web, iOS, Android, and macOS. It reports permission, recording state, duration, meter level, interruptions, and capability limits through one headless API. See the [recorder guide](../src/recorder/README.md).

```ts
import { createAudioRecorder } from 'onyxia/recorder'

const recorder = createAudioRecorder()
await recorder.start()
const take = await recorder.stop()
await upload(take.bytes, { type: take.mimeType })
recorder.dispose()
```

#### Limitations

- Linux and Windows are unsupported. Browser capture requires a secure context and a user gesture.
- Recording pauses when the app or page backgrounds and needs an explicit resume. Native WAV files are stored in reclaimable app-cache storage; move them to permanent storage for long-term retention.
- The API does not promise background recording or compressed formats such as AAC.
