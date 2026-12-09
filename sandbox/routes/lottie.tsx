import { Lottie, type LottieController } from 'onyxia/lottie'
import { useRef, useState } from 'react'

import { animation } from '../components/lottie-fixture'

export default function LottieDemo() {
  const [asset, setAsset] = useState<'inline' | 'url' | 'slow' | 'bad' | 'missing' | 'none'>('inline')
  const [playing, setPlaying] = useState(false)
  const [loop, setLoop] = useState(false)
  const [events, setEvents] = useState('')
  const [progress, setProgress] = useState(0)
  const player = useRef<LottieController<HTMLDivElement>>(null)
  const record = (event: string) => setEvents((previous) => previous ? `${previous},${event}` : event)
  return (
    <main>
      <h1>Lottie playback</h1>
      <button onClick={() => setAsset('inline')}>Inline</button>
      <button onClick={() => setAsset('url')}>Load remote</button>
      <button onClick={() => setAsset('slow')}>Load slow asset</button>
      <button onClick={() => setAsset('bad')}>Invalid JSON</button>
      <button onClick={() => setAsset('missing')}>Missing URL</button>
      <button onClick={() => setAsset('none')}>Clear</button>
      <button onClick={() => setPlaying(true)}>Play</button>
      <button onClick={() => setPlaying(false)}>Pause</button>
      <button onClick={() => player.current?.seek(0.5)}>Seek</button>
      <button onClick={() => setLoop((value) => !value)}>Toggle loop</button>
      <Lottie
        ref={player}
        source={asset === 'none' ? undefined : asset === 'url' || asset === 'slow' || asset === 'missing'
          ? { url: asset === 'missing' ? '/missing-lottie.json' : asset === 'slow' ? '/lottie-fixture?slow=1' : '/lottie-fixture' }
          : { data: asset === 'inline' ? animation : '{bad' }}
        playing={playing}
        loop={loop}
        speed={2}
        fit="fill"
        onLoaded={(duration) => record(`loaded:${duration}`)}
        onError={() => record('error')}
        onEnded={() => record('ended')}
        onProgress={setProgress}
        aria-label="Moving square"
        style={{ width: 200, height: 120 }}
      />
      <output data-testid="events">{events}</output>
      <output data-testid="progress">{progress.toFixed(2)}</output>
    </main>
  )
}
