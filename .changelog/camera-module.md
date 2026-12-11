---
hype: 45
---

### Add the Onyxia camera module

`onyxia/camera` exposes One's inline camera and permission APIs alongside an observable recording-session controller with elapsed-time updates. One remains responsible for capture behavior and media output. See the [camera usage guide](../src/camera/README.md).

```tsx
import { useRef, useState } from 'react'
import type { CameraHandle } from 'onyxia/camera'
import { Camera, createCameraSession } from 'onyxia/camera'

function CameraRecorder() {
  const ref = useRef<CameraHandle>(null)
  const [ready, setReady] = useState(false)
  const session = useRef<ReturnType<typeof createCameraSession> | null>(null)
  return <>
    <Camera ref={ref} style={{ flex: 1 }} codeTypes={[]}
      onStateChange={(state) => setReady(state === 'ready')} />
    <button type="button" disabled={!ready} onClick={() => {
      if (ref.current) {
        session.current ??= createCameraSession(ref.current)
        void session.current.startRecording()
      }
    }}>Record</button>
  </>
}
```
