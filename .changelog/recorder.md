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
