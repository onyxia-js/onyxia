---
hype: 75
---

### Embedded video for One apps

Use `onyxia/video` for inline playback with source changes, seek, timing, lifecycle callbacks, and customizable controls. Web, iOS and macOS support mute. Stretch-to-fill is available on those platforms and with Android’s Media3 surface.

```tsx
import { Video } from "onyxia/video";

<Video
  src="/lesson.mp4"
  poster="/lesson.jpg"
  fit="fill"
  surfaceStyle={{ height: 220 }}
  onReady={({ duration }) => console.log(duration)}
  onTimeUpdate={({ position }) => console.log(position)}
  onDurationChange={({ duration }) => console.log(duration)}
  controls={({ play, seekTo, currentTime, duration }) => (
    <>
      <button type="button" onClick={play}>
        Play lesson
      </button>
      <button type="button" onClick={() => seekTo(30_000)}>
        Skip to 0:30
      </button>
      <button type="button" onClick={() => console.log(currentTime(), duration())}>
        Read playback times
      </button>
    </>
  )}
/>;
```

Use `<Video src="/lesson.mp4" />` for the default transport with a seek slider and five-second seek buttons.

With `useVideo({ src })`, call `player.seekTo(30_000)` before rendering `player.surface` to cue the clip at 0:30.


Reuse the default transport with translated labels, for example `<VideoControls player={player} labels={{ play: "Reproducir" }} />`.

Retry failed media at the same URL with `player.reload()` from `useVideo({ src })`.

Use `<Video src="" poster="/lesson.jpg" fit="cover" />` to keep a fitted poster visible when a clip is cleared.

With `useVideoControlVisibility({ playing: player.state.playing })`, render your overlay when `transport.visible` and keep a reveal button wired to `transport.toggle`.

Use `<Video src="/lesson.mp4" onFirstFrame={() => console.log("Frame ready")} />` to react to a host frame-ready signal. With `useVideo`, keep your poster visible until `player.state.started && player.state.frameReady` on hosts that report frame readiness.

Render `{player.state.seeking && <span role="status">Seeking…</span>}` to show a pending seek in an app-owned transport.

See the [video usage guide](../src/video/README.md) for the headless controller and host support.
