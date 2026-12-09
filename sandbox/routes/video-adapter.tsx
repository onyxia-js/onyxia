import { StrictMode, useEffect, useState } from 'react'
import { useVideo, Video, type VideoAdapter, type VideoSurfaceProps } from 'onyxia/video'
import { delayedEventAdapter } from '../components/DelayedEventVideoAdapter'

function UnavailableSurface({ report }: VideoSurfaceProps) {
  useEffect(() => {
    report({ loading: false, error: 'Embedded video is unavailable in this fixture' })
  }, [report])
  return null
}

const unavailableAdapter: VideoAdapter = {
  Host: UnavailableSurface,
  capabilities: { playback: false, mute: false, fill: false, nativeControls: false },
}

export default function VideoAdapterRoute() {
  return <StrictMode><VideoAdapterFixture /></StrictMode>
}

function VideoAdapterFixture() {
  const [unavailable, setUnavailable] = useState(false)
  const player = useVideo({ src: 'test-adapter', adapter: delayedEventAdapter })
  return (
    <main>
      <button type="button" onClick={() => setUnavailable(true)}>
        Show unavailable playback
      </button>
      {unavailable && <Video src="unsupported" adapter={unavailableAdapter} />}
      {player.surface}
      <button type="button" onClick={() => player.setMuted(!player.muted)}>
        {player.muted ? 'Unmute clip' : 'Mute clip'}
      </button>
      <button type="button" disabled={!player.state.ready} onClick={() => player.seekTo(1000)}>
        {player.state.position === 1000 ? 'At first cue' : 'Jump to first cue'}
      </button>
      <button type="button" disabled={!player.state.ready} onClick={player.state.playing ? player.pause : player.play}>
        {player.state.playing ? 'Pause clip' : 'Play clip'}
      </button>
      <p>{player.muted ? 'Audio muted' : 'Audio enabled'}</p>
      <p>{`Position ${player.state.position}`}</p>
      <p>{player.state.seeking ? 'Seek pending' : 'Seek settled'}</p>
      <p>{player.state.playing ? 'Playing' : 'Stopped'}</p>
    </main>
  )
}
