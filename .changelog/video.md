---
hype: 75
---

### Embedded video for One apps

Play inline video with posters, seeking, and customizable or headless playback controls. Playback state and lifecycle events support custom overlays and recovery from media errors. The module supports web, iOS, macOS, and Android.

```tsx
import { Video } from "onyxia/video";

export function LessonVideo() {
  return <Video src="/lesson.mp4" poster="/lesson.jpg" />;
}
```

See the [video usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/video/README.md).
