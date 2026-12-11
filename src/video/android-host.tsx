import * as android from 'one/android'
import {
  type ComponentProps,
  type ComponentType,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import type { VideoCommand, VideoSurfaceProps } from 'onyxia/video/host-types.js'
import { milliseconds, nativeStatus } from 'onyxia/video/session.js'
import { fitSurface } from 'onyxia/video/surface-layout.js'
import { useSurfaceLayout } from 'onyxia/video/use-surface-layout.js'

export const capabilities = {
  playback: true,
  get mute() {
    return Reflect.get(android.Android.VideoPlayer, 'supportsMuted') === true
  },
  fill: true,
  nativeControls: false,
}

// Released One hosts expose contain and cover in their declarations. An upgraded
// host can opt into fill and mute without changing the Onyxia peer dependency.
type AndroidPlayerProps = Omit<
  ComponentProps<typeof android.Android.VideoPlayer>,
  'contentFit' | 'onVideoReady' | 'onPlaybackStatus'
> & {
  contentFit: VideoSurfaceProps['fit']
  muted?: boolean
  onVideoReady?: (width: number, height: number, durationMs?: number) => void
  onPlaybackStatus?: (
    status: string,
    positionMs: number,
    durationMs: number,
    playWhenReady?: boolean,
    seeking?: boolean,
  ) => void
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
}: VideoSurfaceProps) {
  const Player = android.Android
    .VideoPlayer as ComponentType<AndroidPlayerProps>

  const nativeFill = Reflect.get(Player, 'supportsFill') === true
  const legacyFill = fit === 'fill' && !nativeFill
  const { viewport, frame, video, onVideoSize } = useSurfaceLayout(!nativeFill)
  const [queue, setQueue] = useState<
    { kind: VideoCommand; revision: number; position: number }[]
  >([])

  const [ready, setReady] = useState(false)
  const nativeReady = useRef(false)
  const preparingIntent = useRef<boolean | undefined>(undefined)
  const metadataPending = useRef(false)
  const latestDuration = useRef(0)
  const playbackEnabled = useRef(false)
  const buffering = useRef(false)
  const reportsPlayWhenReady = useRef(false)
  const [firstFrame, setFirstFrame] = useState(false)
  const [started, setStarted] = useState(false)
  const revision = useRef(0)
  const attached = useRef(true)
  const [command, setCommand] = useState<(typeof queue)[number]>()
  const hasPending = queue.length > 0
  const nextCommand = useRef<(typeof queue)[number] | undefined>(undefined)

  useLayoutEffect(() => {
    nextCommand.current = queue[0]
  }, [queue])

  useLayoutEffect(() => {
    attached.current = true
    connect((kind, position = 0) => {
      const next = { kind, position, revision: ++revision.current }
      const preparing =
        !nativeReady.current || preparingIntent.current !== undefined

      if (preparing && kind !== 'seek') {
        preparingIntent.current = kind === 'play'
        report({ playing: preparingIntent.current, loading: true })
      }

      // Keep a seek followed by play in separate host commits even when
      // the caller sends both actions in the same React event.
      setQueue((previous) => {
        if (preparing) {
          return [
            ...previous.filter(
              (queued) => (queued.kind === 'seek') !== (kind === 'seek'),
            ),
            next,
          ]
        }

        if (kind === 'seek' && previous.at(-1)?.kind === 'seek') {
          return [...previous.slice(0, -1), next]
        }

        return [...previous, next]
      })
    })

    return () => {
      attached.current = false
      connect(null)
    }
  }, [connect, report])

  useEffect(() => {
    if (!ready || !hasPending) {
      return
    }

    // Give the native view a render turn to observe each command revision.
    // Keep the last revision mounted when the queue becomes empty.
    const timer = setTimeout(() => {
      // A drag can replace the next seek more often than the host commits.
      // Send the latest position without postponing the scheduled commit.
      const pending = nextCommand.current

      if (!pending || pending.revision <= (command?.revision ?? 0)) {
        return
      }

      if (pending.kind !== 'seek') {
        preparingIntent.current = undefined
        playbackEnabled.current = pending.kind === 'play'
        // Legacy hosts can omit a status event when only play intent changes.
        if (buffering.current && !reportsPlayWhenReady.current) {
          report({ playing: playbackEnabled.current })
        }
      }

      setCommand(pending)
      setQueue((previous) =>
        previous[0] === pending ? previous.slice(1) : previous,
      )
    }, 40)

    return () => clearTimeout(timer)
  }, [ready, hasPending, command, report])

  const fillStyle =
    legacyFill && frame && video ? fitSurface(frame, video, fit) : undefined

  return (
    <div
      ref={viewport}
      style={{
        width: '100%',
        height: '100%',
        ...style,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ width: '100%', height: '100%', ...fillStyle }}>
        <Player
          url={src}
          {...(capabilities.mute ? { muted } : {})}
          contentFit={legacyFill ? 'contain' : fit}
          command={command?.kind}
          commandRevision={command?.revision}
          seekToMs={command?.position}
          style={{ width: '100%', height: '100%', pointerEvents: 'none' }}
          onFirstFrame={() => {
            if (!attached.current) {
              return
            }

            setFirstFrame(true)
            report({ frameReady: true })
          }}
          onVideoReady={(width, height, durationMs) => {
            if (!attached.current) {
              return
            }

            if (!nativeFill) {
              onVideoSize(width, height)
            }

            nativeReady.current = true
            setReady(true)

            const duration =
              durationMs ??
              (latestDuration.current > 0 ? latestDuration.current : undefined)

            if (duration === undefined) {
              // Legacy Media3 hosts publish timing in the next status event.
              metadataPending.current = true
            } else {
              metadataPending.current = false
              report({
                duration: milliseconds(duration),
                ready: true,
                loading: preparingIntent.current === true,
              })
            }
          }}
          onVideoError={(error) => {
            if (!attached.current) {
              return
            }

            metadataPending.current = false
            preparingIntent.current = undefined
            buffering.current = false
            report({ error, playing: false, loading: false, seeking: false })
          }}
          onPlaybackStatus={(
            status,
            position,
            duration,
            playWhenReady,
            seeking,
          ) => {
            if (!attached.current) {
              return
            }

            if (status === 'playing') {
              setStarted(true)
            }

            buffering.current = status === 'loading'
            if (playWhenReady !== undefined) {
              reportsPlayWhenReady.current = true
            }

            // Preserve legacy playback intent across repeated endpoint reports.
            if (status !== 'loading' && status !== 'ended') {
              playbackEnabled.current = status === 'playing'
            }

            const update = nativeStatus(
              status,
              position,
              duration,
              playWhenReady ?? playbackEnabled.current,
            )

            if (status !== 'failed' && status !== 'ended') {
              const requested = preparingIntent.current

              if (requested !== undefined) {
                update.playing = requested
              }

              if (!nativeReady.current || requested === true) {
                update.loading = true
              }
            }

            if (seeking !== undefined) {
              update.seeking = seeking
            }

            latestDuration.current = milliseconds(duration)
            if (
              metadataPending.current &&
              status !== 'loading' &&
              status !== 'failed'
            ) {
              metadataPending.current = false
              update.ready = true
            }

            report(update)
          }}
          accessibilityLabel={label}
        />
      </div>
      {poster && !(started && firstFrame) && (
        <img
          src={poster}
          alt=""
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            objectFit: fit,
          }}
        />
      )}
    </div>
  )
}
