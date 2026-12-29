---
hype: 35
---

### Stop camera startup when the session closes

Disposing a [camera session](https://github.com/onyxia-js/onyxia/blob/main/src/camera/README.md) from its first `starting` notification now rejects the start request before opening the camera. If the host has already received the start request, `dispose()` waits for recording to begin and then stops it.

```ts
import type { CameraSession } from 'onyxia/camera'

function watchStartup(session: CameraSession, isClosed: () => boolean) {
  return session.subscribe(({ state }) => {
    if (state === 'starting' && isClosed()) {
      session.dispose().catch(console.error)
    }
  })
}
```

A stop requested from a `stopping` listener now joins the original stop, including its result or failure.

```ts
import type { CameraSession } from 'onyxia/camera'

function observeStop(session: CameraSession) {
  return session.subscribe(({ state }) => {
    if (state === 'stopping') {
      void session.stopRecording().then(console.log, console.error)
    }
  })
}
```
