---
hype: 35
---

### Stop camera startup when the session closes

Disposing a [camera session](../src/camera/README.md) from its first `starting` notification now rejects the start request before opening the camera. If the host is already starting, disposal waits for it and stops the take.

```ts
import type { CameraSession } from 'onyxia/camera'

async function closeCamera(session: CameraSession) {
  await session.dispose()
}
```
