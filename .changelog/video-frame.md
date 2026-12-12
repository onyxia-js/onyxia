---
hype: 45
---

### Extract a video poster

Extract a bounded JPEG from a local video at a chosen time, and store its bytes wherever your app owns media files.

```ts
import { extractVideoFrame } from 'onyxia/video-frame'

declare const videoUri: string
const poster = await extractVideoFrame({
  source: { uri: videoUri },
  timeMs: 500,
  maxWidth: 640,
  maxHeight: 640,
})
```

See the [video frame guide](../src/video-frame/README.md) for storage and failure handling.

#### Limitations

Available on iOS, macOS and web; Android, Linux and Windows are unsupported. Browser inputs must be a Blob or live blob URL. The selected frame can be near the requested time. Pixel limits do not bound encoded byte size or peak decoder memory.
