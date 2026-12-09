import { One } from 'one'
import { useLayoutEffect, useRef, useState } from 'react'
import { useVideo, useVideoControlVisibility, VideoControls, type VideoAdapter, type VideoFit, type VideoHandle, type VideoSurfaceProps } from 'onyxia/video'

const clips = [
  One.platform === 'web' ? '/video/clip.webm' : new URL('../public/video/clip.mp4', import.meta.url).href,
  One.platform === 'web' ? '/video/second.webm' : new URL('../public/video/second.mp4', import.meta.url).href,
  One.platform === 'web' ? 'data:video/mp4;base64,bm90LW1lZGlh' : 'https://127.0.0.1:1/missing.mp4',
]

function DelayedEventSurface({ connect, report }: VideoSurfaceProps) {
  useLayoutEffect(() => {
    connect((command, position) => {
      if (command === 'seek') report({ position })
    })
    report({ ready: true, loading: false, duration: 3034 })
    return () => {
      connect(null)
      queueMicrotask(() => report({ playing: true, position: 2000 }))
    }
  }, [connect, report])
  return <p>Test adapter surface</p>
}

const delayedEventAdapter: VideoAdapter = {
  Host: DelayedEventSurface,
  capabilities: { playback: true, mute: false, fill: false, nativeControls: false },
}

export default function VideoDemo() {
  const [clip, setClip] = useState(0)
  const [loop, setLoop] = useState(false)
  const [stopAtEnd, setStopAtEnd] = useState(false)
  const [customControls, setCustomControls] = useState(false)
  const [overlayControls, setOverlayControls] = useState(false)
  const [autoHideOverlay, setAutoHideOverlay] = useState(false)
  const [localizedControls, setLocalizedControls] = useState(false)
  const [testAdapter, setTestAdapter] = useState(false)
  const [surfaceVisible, setSurfaceVisible] = useState(true)
  const [fit, setFit] = useState<VideoFit>('contain')
  const [ends, setEnds] = useState(0)
  const [muteRequests, setMuteRequests] = useState(0)
  const [errors, setErrors] = useState(0)
  const [readyDuration, setReadyDuration] = useState(0)
  const [observedPosition, setObservedPosition] = useState(0)
  const [observedDuration, setObservedDuration] = useState(0)
  const [timingRead, setTimingRead] = useState("")
  const [controlled, setControlled] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [lastRequest, setLastRequest] = useState<boolean | null>(null)
  const player = useVideo({
    adapter: testAdapter ? delayedEventAdapter : undefined,
    src: clips[clip] ?? '',
    label: 'Test clip',
    poster: One.platform === 'web' ? '/video/poster.png' : new URL('../public/video/poster.png', import.meta.url).href,
    fit,
    loop,
    autoPlay: clip === 2,
    playing: controlled ? playing : undefined,
    onPlayingChange: setLastRequest,
    onMutedChange: () => setMuteRequests((count) => count + 1),
    onReady: ({ duration }) => setReadyDuration(Math.round(duration)),
    onTimeUpdate: ({ position }) => setObservedPosition(Math.round(position)),
    onDurationChange: ({ duration }) => setObservedDuration(Math.round(duration)),
    onEnded: () => {
      setEnds((count) => count + 1)
      if (stopAtEnd) player.pause()
    },
    onError: () => setErrors((count) => count + 1),
  })
  const oldPlayer = useRef<VideoHandle>(null)
  const { state } = player
  const overlay = useVideoControlVisibility({ playing: state.playing, hideAfter: autoHideOverlay ? 500 : 0 })
  return (
    <main style={{ padding: 24, paddingTop: 'calc(24px + env(safe-area-inset-top))' }}>
      <h1>Video playback</h1>
      <div style={{ width: 280, height: 158, position: 'relative', backgroundColor: '#111' }}>
        {surfaceVisible && player.surface}
        {overlayControls && overlay.visible && (
          <button
            type="button"
            style={{ position: 'absolute', top: 60, left: 90, zIndex: 1 }}
            disabled={!state.ready}
            onClick={state.playing ? player.pause : player.play}
          >
            {state.playing ? 'Pause overlay' : 'Play overlay'}
          </button>
        )}
      </div>
      <button type="button" onClick={() => { oldPlayer.current = player }}>
        Save playback handle
      </button>
      <button type="button" onClick={() => {
        oldPlayer.current?.setMuted(true)
        oldPlayer.current?.play()
        oldPlayer.current?.seekTo(1000)
      }}>
        Send commands through saved handle
      </button>
      <button type="button" onClick={() => setTimingRead(`${Math.round(player.currentTime())} of ${Math.round(player.duration())}`)}>
        Read playback times
      </button>
      {timingRead && <p>{timingRead}</p>}
      <button type="button" aria-pressed={testAdapter} onClick={() => setTestAdapter(!testAdapter)}>
        Use delayed-event test adapter
      </button>
      <button type="button" onClick={() => setSurfaceVisible(!surfaceVisible)}>
        {surfaceVisible ? 'Detach video surface' : 'Attach video surface'}
      </button>
      <button type="button" aria-pressed={customControls} onClick={() => setCustomControls(!customControls)}>
        Use custom controls
      </button>
      <button type="button" aria-pressed={overlayControls} onClick={() => setOverlayControls(!overlayControls)}>
        Show overlay control
      </button>
      {overlayControls && (
        <button type="button" aria-pressed={autoHideOverlay} onClick={() => setAutoHideOverlay(!autoHideOverlay)}>
          Auto-hide overlay
        </button>
      )}
      {overlayControls && (
        <button type="button" aria-expanded={overlay.visible} disabled={!state.playing} onClick={overlay.toggle}>
          {overlay.visible ? 'Hide overlay transport' : 'Reveal overlay transport'}
        </button>
      )}
      <button type="button" aria-pressed={localizedControls} onClick={() => setLocalizedControls(!localizedControls)}>
        Localize default controls
      </button>
      {customControls ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={!state.ready}
            onClick={state.playing ? player.pause : player.play}
          >
            {state.playing ? 'Pause clip' : 'Play clip'}
          </button>
          <button type="button" disabled={!state.ready} onClick={() => player.seekTo(1000)}>
            Jump to first cue
          </button>
          {player.capabilities.mute && (
            <button type="button" aria-pressed={player.muted} onClick={() => player.setMuted(!player.muted)}>
              Toggle clip audio
            </button>
          )}
        </div>
      ) : (
        <VideoControls
          player={player}
          labels={localizedControls ? {
            group: 'Controles de video',
            play: 'Reproducir',
            pause: 'Pausar',
            back: 'Retroceder 5 segundos',
            forward: 'Avanzar 5 segundos',
            seek: 'Posición en segundos',
            mute: 'Silenciar',
            retry: 'Reintentar',
            unknownDuration: 'Duración desconocida',
          } : undefined}
          formatTime={localizedControls ? (milliseconds) => `${Math.floor(milliseconds / 1000)} s` : undefined}
        />
      )}
      <button type="button" onClick={() => setControlled(!controlled)} aria-pressed={controlled}>
        Control playback
      </button>
      {controlled && (
        <button type="button" onClick={() => setPlaying(!playing)}>
          {playing ? 'Apply pause' : 'Apply play'}
        </button>
      )}
      <button type="button" onClick={() => player.seekTo(1000)}>Seek to one second</button>
      <button type="button" onClick={() => setFit('contain')} aria-pressed={fit === 'contain'}>Contain frame</button>
      <button type="button" onClick={() => setFit('cover')} aria-pressed={fit === 'cover'}>Cover frame</button>
      {player.capabilities.fill && (
        <button type="button" onClick={() => setFit('fill')} aria-pressed={fit === 'fill'}>Fill frame</button>
      )}
      <button type="button" aria-pressed={stopAtEnd} onClick={() => setStopAtEnd(!stopAtEnd)}>
        Stop after this pass
      </button>
      <button type="button" onClick={() => setLoop(!loop)} aria-pressed={loop}>Loop</button>
      <button type="button" onClick={() => setClip(0)}>Short clip</button>
      <button type="button" onClick={() => setClip(1)}>Long clip</button>
      <button type="button" onClick={() => setClip(2)}>Missing clip</button>
      <button type="button" onClick={() => setClip(3)}>Clear clip</button>
      <p>{state.ready ? 'Metadata ready' : 'Metadata pending'}</p>
      <p>{state.playing ? 'Playing' : 'Stopped'}</p>
      <p>{`Position ${Math.round(state.position)}`}</p>
      <p>{`Duration ${Math.round(state.duration)}`}</p>
      <p>{`Prepared at ${readyDuration}`}</p>
      <p>{`Time event ${observedPosition}`}</p>
      <p>{`Length event ${observedDuration}`}</p>
      <p>{`Ends ${ends}`}</p>
      <p>{`Errors ${errors}`}</p>
      {lastRequest !== null && <p>{lastRequest ? 'Play requested' : 'Pause requested'}</p>}
      {player.muted && <p>Audio muted</p>}
      <p>{`Mute requests ${muteRequests}`}</p>
      {state.error && <p>Playback failed</p>}
    </main>
  )
}
