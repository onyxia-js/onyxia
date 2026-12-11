import { One } from 'one'
import { useLayoutEffect, useRef } from 'react'
import type { VideoSurfaceProps } from 'onyxia/video/host-types.js'
import { milliseconds } from 'onyxia/video/session.js'

export const capabilities = {
  playback: true,
  mute: true,
  fill: true,
  nativeControls: false,
}

function timing(video: HTMLVideoElement) {
  return {
    position: milliseconds(video.currentTime * 1000),
    duration: milliseconds(video.duration * 1000),
  }
}

export function Host({
  src,
  poster,
  fit,
  muted,
  label,
  style,
  report,
  connect,
  onVideoSize,
  onPlaybackFrame,
}: VideoSurfaceProps & {
  onVideoSize?: (width: number, height: number) => void
  onPlaybackFrame?: () => void
}) {
  const ref = useRef<
    HTMLVideoElement & {
      readonly readyState: number
      readonly seeking: boolean
      readonly error: { message: string } | null
    }
  >(null)

  const failure = useRef(0)

  useLayoutEffect(() => {
    const video = ref.current

    if (!video) {
      return
    }

    let reportedMediaFailure = false
    const reportMediaError = (fallback = 'Video could not be loaded') => {
      if (reportedMediaFailure) {
        return
      }

      reportedMediaFailure = true
      report({
        playing: false,
        loading: false,
        seeking: false,
        error: video.error?.message || fallback,
      })
    }

    const size = () => onVideoSize?.(video.videoWidth, video.videoHeight)
    let hasFrame = false
    let hasPlayed = false
    let showedFrame = false
    const showPlaybackFrame = () => {
      if (!hasFrame || !hasPlayed || showedFrame) {
        return
      }

      showedFrame = true
      onPlaybackFrame?.()
    }

    const events = {
      loadedmetadata: () => {
        size()
        report({ ...timing(video), ready: true })
      },
      resize: size,
      loadeddata: () => {
        hasFrame = true
        report({ frameReady: true })
        showPlaybackFrame()
      },
      canplay: () => report({ loading: false }),
      waiting: () => report({ loading: true, playing: !video.paused }),
      playing: () => {
        reportedMediaFailure = false
        hasPlayed = true
        showPlaybackFrame()
        report({
          started: true,
          playing: true,
          loading: false,
          ended: false,
          error: null,
        })
      },
      pause: () => report({ ...timing(video), playing: false, loading: false }),
      timeupdate: () => report(timing(video)),
      seeking: () => report({ seeking: true }),
      seeked: () => {
        if (video.seeking) {
          return
        }

        // A paused seek can reach the endpoint without a playback pass ending.
        report({
          ...timing(video),
          seeking: false,
          ...(!video.ended ? { ended: false } : {}),
        })
      },
      durationchange: () => report(timing(video)),
      ended: () =>
        report({
          ...timing(video),
          ended: true,
          seeking: false,
          playing: false,
          loading: false,
        }),
      error: () => reportMediaError(),
    }

    for (const [name, listener] of Object.entries(events)) {
      video.addEventListener(name, listener)
    }

    connect((kind, position = 0) => {
      const attempt = kind === 'seek' ? failure.current : ++failure.current

      switch (kind) {
        case 'play':
          void video.play().catch((error: unknown) => {
            if (failure.current !== attempt || reportedMediaFailure) {
              return
            }

            const message =
              error instanceof Error ? error.message : String(error)

            if (
              video.error ||
              (error instanceof Error && error.name === 'NotSupportedError')
            ) {
              reportMediaError(message)
            } else {
              report({ playing: false, loading: false, error: message })
            }
          })

          break
        case 'pause':
          video.pause()
          break
        case 'seek':
          video.currentTime = position / 1000
          // One can deliver the seeking and seeked events in the same batch.
          if (video.seeking) {
            report({ seeking: true })
          }

          break
      }
    })

    let attached = true

    queueMicrotask(() => {
      if (!attached) {
        return
      }

      if (video.error) {
        events.error()
      }

      if (video.readyState >= 1) {
        events.loadedmetadata()
      }

      // A browser can have loaded a cached frame before listeners attached.
      if (One.platform === 'web' && video.readyState >= 2) {
        events.loadeddata()
      }

      if (video.readyState >= 3) {
        events.canplay()
      }
    })

    return () => {
      attached = false
      for (const [name, listener] of Object.entries(events)) {
        video.removeEventListener(name, listener)
      }

      ++failure.current
      // Native teardown already disposes the player before this cleanup.
      if (One.platform === 'web') {
        video.pause()
      }

      connect(null)
    }
  }, [connect, report, onVideoSize, onPlaybackFrame])

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      muted={muted}
      playsInline
      aria-label={label}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: fit,
        ...style,
      }}
    />
  )
}
