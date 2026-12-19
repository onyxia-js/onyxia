---
hype: 48
---

### Subscribe to video state in each control

Playback progress can now update the seek bar without rerendering the play button or its parent. Onyxia now includes Valtio as a runtime dependency.

**Breaking change for [custom video controls](https://github.com/onyxia-js/onyxia/blob/main/src/video/README.md#subscribe-inside-each-control) and Lightbox video transports.** Direct reads no longer subscribe to updates. Call `useSnapshot(player.state$)` in each control, read `muted` from the snapshot instead of `player.muted`, and pass the snapshot to `player.getSeekProps(state)`.

```tsx
import { Slider } from 'onyxia/controls'
import { useSnapshot } from 'onyxia/valtio'
import { useVideo, type VideoController } from 'onyxia/video'

function Clip({ src }: { src: string }) {
  const player = useVideo({ src })
  return (
    <section>
      {player.surface}
      <Transport player={player} />
      <Seek player={player} />
    </section>
  )
}

function Seek({ player }: { player: VideoController }) {
  const state = useSnapshot(player.state$)
  return <Slider aria-label="Seek" {...player.getSeekProps(state)} />
}

function Transport({ player }: { player: VideoController }) {
  const { playing, muted } = useSnapshot(player.state$)
  return (
    <>
      <button type="button" onClick={playing ? player.pause : player.play}>
        {playing ? 'Pause' : 'Play'}
      </button>
      {player.capabilities.mute && (
        <button type="button" aria-pressed={muted} onClick={() => player.setMuted(!muted)}>
          Mute
        </button>
      )}
    </>
  )
}
```
