---
hype: 55
---

### Extract video posters on Android

Use [`onyxia/video-frame`](https://github.com/onyxia-js/onyxia/blob/main/src/video-frame/README.md) to extract an orientation-corrected JPEG from a finalized local video on Android. This includes decodable fragmented MP4s that report zero duration. The poster fits both bounds without enlarging smaller frames.

```ts
import { extractVideoFrame } from 'onyxia/video-frame'

async function poster(uri: string) {
  return extractVideoFrame({
    source: { uri },
    timeMs: 0,
    maxWidth: 640,
    maxHeight: 640,
    quality: 0.85,
  })
}
```

#### Limitations

Android requires a new native build and a readable local `file:` URL. The device must support the video codec. Android omits `actualTimeMs`.
