import { useVideo } from 'onyxia/video'
import { delayedEventAdapter } from '../components/DelayedEventVideoAdapter'

export default function VideoAdapterRoute() {
  const player = useVideo({ src: 'test-adapter', adapter: delayedEventAdapter })
  return (
    <main>
      {player.surface}
      <button type="button" onClick={() => player.setMuted(!player.muted)}>
        {player.muted ? 'Unmute clip' : 'Mute clip'}
      </button>
      <button type="button" onClick={() => player.seekTo(1000)}>
        {player.state.position === 1000 ? 'At first cue' : 'Jump to first cue'}
      </button>
      <button type="button" onClick={player.state.playing ? player.pause : player.play}>
        {player.state.playing ? 'Pause clip' : 'Play clip'}
      </button>
      <p>{player.muted ? 'Audio muted' : 'Audio enabled'}</p>
      <p>{`Position ${player.state.position}`}</p>
      <p>{player.state.playing ? 'Playing' : 'Stopped'}</p>
    </main>
  )
}
