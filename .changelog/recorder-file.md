---
hype: 72
---

### Record longer takes directly to a file

[Recorders](../src/recorder/README.md) can write WAV audio to an app-private cache file without returning a full byte array. Cancelling a pending microphone request prevents late capture. A previous take finishing late cannot cancel its replacement, and subscriber exceptions no longer discard completed recordings. Handle the new `limited` and `finalizing` states in exhaustive state checks.

```ts
import { createFileRecorder } from 'onyxia/recorder'

const recorder = createFileRecorder()
await recorder.start({ maxDurationSeconds: 600 })
// When the user stops or the recorder reaches the limit
const take = await recorder.stop()
console.log(take.path)
recorder.dispose()
```

#### Limitations

Web file recording requires origin-private file storage. Move or delete completed cache files when finished.
