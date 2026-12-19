---
hype: 25
---

### One compatibility and camera interruptions

**Breaking change.** Update One to meet the [new peer requirement](package.json). Onyxia now relies on One's promise-based macOS save panel and camera recording handles.

A [camera session](src/camera/README.md#observe-a-recording-session) reports completion or failure even when the host ends a take before you press Stop.

```ts
import { createCameraSession, type CameraHandle } from 'onyxia/camera'

async function record(camera: CameraHandle) {
  const session = createCameraSession(camera)
  session.subscribe(({ recording, error }) => {
    if (recording) console.log(recording.uri)
    if (error) console.error(error)
  })
  await session.startRecording()
  return session
}
```
