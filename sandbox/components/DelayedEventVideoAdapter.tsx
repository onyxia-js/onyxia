import { useLayoutEffect } from 'react'
import type { VideoAdapter, VideoSurfaceProps } from 'onyxia/video'

function DelayedEventSurface({ connect, report }: VideoSurfaceProps) {
  useLayoutEffect(() => {
    connect((command, position) => {
      if (command === 'seek') report({ position })
      else report({ playing: command === 'play' })
    })
    report({ ready: true, loading: false, duration: 3034 })
    return () => {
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
