---
hype: 48
---

### Subscribe to playback changes in individual controls

A progress update can now refresh the clock without rerendering the player or its play button. **Breaking change** for [custom video controls](https://github.com/onyxia-js/onyxia/blob/main/src/video/README.md#subscribe-inside-each-control) and Lightbox video transports. Read playback fields with `useSnapshot(player.state$)` in a child component. Direct reads no longer subscribe, and `player.muted` moved to `state.muted`. Pass the snapshot to `player.getSeekProps(state)`. Valtio now ships as a runtime dependency.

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
