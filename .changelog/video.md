### Embedded video for One apps

Use `onyxia/video` for inline playback with source changes, seek, timing, lifecycle callbacks, and customizable controls. Web, iOS and macOS support mute and stretch-to-fill. Android uses One's Media3 player.

```tsx
import { Video } from "onyxia/video";

<Video
  src="/lesson.mp4"
  poster="/lesson.jpg"
  surfaceStyle={{ height: 220 }}
  onReady={({ duration }) => console.log(duration)}
  controls={({ play, seekTo }) => (
    <>
      <button type="button" onClick={play}>
        Play lesson
      </button>
      <button type="button" onClick={() => seekTo(30_000)}>
        Skip to 0:30
      </button>
    </>
  )}
/>;
```

See the [video usage guide](../src/video/README.md) for the headless controller and host support.
