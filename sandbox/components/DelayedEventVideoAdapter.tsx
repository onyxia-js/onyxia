import { useLayoutEffect } from 'react'
import type { VideoAdapter, VideoSurfaceProps } from 'onyxia/video'

function DelayedEventSurface({ connect, report }: VideoSurfaceProps) {
  useLayoutEffect(() => {
    let pending: ReturnType<typeof setTimeout> | undefined
    connect((command, position) => {
      if (command === 'seek') {
        clearTimeout(pending)
        report({ seeking: true })
        pending = setTimeout(() => report({ position, seeking: false }), 250)
      } else if (command === 'play') report({ started: true, playing: true })
      else report({ playing: false })
    })
    report({ ready: true, loading: false, duration: 3034 })
    return () => {
      clearTimeout(pending)
      connect(null)
      queueMicrotask(() => report({ playing: true, position: 2000 }))
    }
  }, [connect, report])
  return <p>Test adapter surface</p>
}

export const delayedEventAdapter: VideoAdapter = {
  Host: DelayedEventSurface,
  capabilities: { playback: true, mute: true, fill: false, nativeControls: false },
}
