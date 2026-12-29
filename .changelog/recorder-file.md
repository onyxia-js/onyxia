---
hype: 72
---

### Record longer takes directly to a file

Use [`createFileRecorder()`](https://github.com/onyxia-js/onyxia/blob/main/src/recorder/README.md#record-directly-to-a-file) to stream WAV audio to an app-private cache file without loading the whole recording into JavaScript.

**Compatibility change** — Add `limited` and `finalizing` to exhaustive recorder state checks. At the duration limit, capture stops in `limited`. Call `stop()` to finalize the file and await it before starting another take.

```ts
import { createFileRecorder } from 'onyxia/recorder'

async function recordTenMinutes() {
  const recorder = createFileRecorder()
  try {
    await recorder.start({ maxDurationSeconds: 600 })
    await new Promise<void>((resolve, reject) => {
      recorder.subscribe(({ state, error }) => {
        if (state === 'limited') resolve()
        if (state === 'error') reject(error)
      })
    })
    const take = await recorder.stop()
    return take.path
  } finally {
    recorder.dispose()
  }
}
```

Cancelling while microphone permission is pending now prevents capture from starting. A late result from an earlier take can no longer cancel the next one, and errors in subscribers no longer discard completed recordings.

#### Limitations

- On the web, file recording requires origin-private file storage and fails if pending writes exceed 4 MiB.
- Move or delete completed cache files when you’re done with them.
