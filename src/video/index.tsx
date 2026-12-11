import { One } from 'one'
import { Slider } from 'one/ui'
import { cx } from '../cx/index.ts'
import {
  type ComponentType,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { getHost } from './host.ts'
import type { VideoCommand, VideoSurfaceProps } from './host-types.ts'
import { Poster } from './poster.tsx'
import { initial, seekPosition, type VideoState } from './session.ts'
import styles from './video.module.css'

type CSSProperties = One.CSSProperties

export type { VideoCommand, VideoSurfaceProps } from './host-types.ts'
export type { VideoState } from './session.ts'

/** Host implementation for use with the shared controller. */
export interface VideoAdapter {
  /** Features implemented by the replacement surface. */
  capabilities: VideoCapabilities
  /** Surface component, mounted once for each source. */
  Host: ComponentType<VideoSurfaceProps>
}

/** Fit the whole frame, crop to cover, or stretch to fill where supported. */
export type VideoFit = 'contain' | 'cover' | 'fill'

/** Playback configuration and lifecycle callbacks for a source. */
export interface VideoOptions {
  /** Media URL. An empty string clears the player. */
  src: string
  /** Poster image URL. */
  poster?: string
  /** Content fit, defaulting to contain. */
  fit?: VideoFit
  /** Desired playing state. When supplied, play and pause request a prop change. */
  playing?: boolean
  /** Start playback for each new source when playing is uncontrolled. */
  autoPlay?: boolean
  /** Desired mute state where supported. */
  muted?: boolean
  /** Restart on end unless controlled playing is false. */
  loop?: boolean
  /** Accessible name for the playback surface. */
  label?: string
  /** Optional app-owned replacement for the built-in host adapter. */
  adapter?: VideoAdapter
  /** Styles for the playback surface. */
  surfaceStyle?: CSSProperties
  /** Called once per load when the host reports metadata readiness. */
  onReady?: (state: VideoState) => void
  /** Called once per load if the host signals first-frame readiness. */
  onFirstFrame?: (state: VideoState) => void
  /** Called when the observed position changes, including after a paused seek. Times are in milliseconds. */
  onTimeUpdate?: (state: VideoState) => void
  /** Called when the observed duration changes. Zero represents an unknown duration. */
  onDurationChange?: (state: VideoState) => void
  /** Called at the end of each pass. Request pause here to prevent automatic replay. */
  onEnded?: (state: VideoState) => void
  /** Called when the host reports a new failure. */
  onError?: (state: VideoState) => void
  /** Receives play and pause requests from shared controls or the handle. */
  onPlayingChange?: (playing: boolean) => void
  /** Receives mute requests from shared controls or the handle. */
  onMutedChange?: (muted: boolean) => void
}

/**
 * Imperative actions for a source session. Actions use the latest playback options.
 * Actions from a retired session are ignored.
 */
export interface VideoHandle {
  /** Start or resume playback, or request a controlled update. */
  play(): void
  /** Pause playback, or request a controlled update. */
  pause(): void
  /** Seek in milliseconds. Nonfinite positions are ignored. */
  seekTo(position: number): void
  /** Read the latest observed position in milliseconds. */
  currentTime(): number
  /** Read the latest observed duration in milliseconds, or zero when unknown. */
  duration(): number
  /** Set mute where supported, or request a controlled update. */
  setMuted(muted: boolean): void
  /** Start a fresh load of the current URL, retaining playback options and mute. */
  reload(): void
}

/** Host features that callers can use to adapt their controls. */
export interface VideoCapabilities {
  /** Whether an embedded playback surface is available. */
  playback: boolean
  /** Whether mute is supported. */
  mute: boolean
  /** Whether stretch-to-fill is supported. */
  fill: boolean
  /** Whether the host adds its own transport controls. */
  nativeControls: boolean
}

/** Playback state, behavior, and the optional built-in surface. */
export interface VideoController extends VideoHandle {
  /** Observed playback state for the current source. */
  state: VideoState
  /** Effective mute setting. */
  muted: boolean
  /** Features implemented by the current host. */
  capabilities: VideoCapabilities
  /** Render this node once to attach the host player. Commands can be issued before attachment. */
  surface: ReactNode
}

function createSession(initialOptions: VideoOptions) {
  let state = initialOptions.src ? initial : { ...initial, loading: false }
  let options: VideoOptions | undefined = initialOptions
  let send: ((kind: VideoCommand, position?: number) => void) | null = null
  let playbackRequests = 0
  let wasAttached = false
  let readyReported = false
  const pending = new Map<
    'seek' | 'playback',
    [kind: VideoCommand, position?: number]
  >()

  const listeners = new Set<() => void>()
  const reportsBeforeConfiguration: Partial<VideoState>[] = []

  function dispatch(kind: VideoCommand, position?: number) {
    if (send) {
      send(kind, position)
    } else {
      const key = kind === 'seek' ? 'seek' : 'playback'

      // Preserve the order of surviving commands after coalescing.
      pending.delete(key)
      pending.set(key, [kind, position])
    }
  }

  const session = {
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    snapshot: () => state,
    configuration: () => options,
    start() {
      if (
        options?.autoPlay &&
        options.playing === undefined &&
        playbackRequests === 0
      ) {
        dispatch('play')
      }
    },
    configure(next: VideoOptions) {
      options = next
      for (const update of reportsBeforeConfiguration.splice(0)) {
        session.report(update)
      }
    },
    disconnect() {
      options = undefined
    },
    connect(next: typeof send) {
      if (!next) {
        if (!send) {
          return
        }

        send = null
        reportsBeforeConfiguration.length = 0
        state = initial
        readyReported = false
        for (const listener of listeners) {
          listener()
        }

        return
      }

      const reattach = wasAttached && !send

      wasAttached = true
      send = next

      const restorePlaying =
        reattach && options?.playing !== undefined && !pending.has('playback')

      const commands = [...pending.values()]

      pending.clear()
      for (const [kind, position] of commands) {
        dispatch(kind, position)
      }

      if (restorePlaying) {
        dispatch(options?.playing ? 'play' : 'pause')
      }
    },
    command(kind: VideoCommand, position?: number) {
      if (kind !== 'seek') {
        playbackRequests++
      }

      dispatch(kind, position)
    },
    requestPlaying(next: boolean) {
      if (!options?.src) {
        return
      }

      if (options.playing === undefined) {
        playbackRequests++
        dispatch(next ? 'play' : 'pause')
      } else if (!next) {
        // A pause requested by onEnded must win over this pass's loop restart.
        playbackRequests++
      }

      options?.onPlayingChange?.(next)
    },
    report(update: Partial<VideoState>) {
      if (!options) {
        // Strict Mode can reconnect the surface before its owner's layout effect.
        if (send) {
          reportsBeforeConfiguration.push(update)
        }

        return
      }

      const previous = state
      const playbackBeforeReport = playbackRequests
      const next = {
        ...previous,
        ...update,
        frameReady: previous.frameReady || update.frameReady === true,
        started: previous.started || update.started === true,
      }

      if (
        Object.keys(update).every((key) =>
          Object.is(
            next[key as keyof VideoState],
            previous[key as keyof VideoState],
          ),
        )
      ) {
        return
      }

      state = next
      for (const listener of listeners) {
        listener()
      }

      if (next.ready && !readyReported) {
        readyReported = true
        options?.onReady?.(next)
      }

      if (next.frameReady && !previous.frameReady) {
        options?.onFirstFrame?.(next)
      }

      if (next.duration !== previous.duration) {
        options?.onDurationChange?.(next)
      }

      if (next.position !== previous.position) {
        options?.onTimeUpdate?.(next)
      }

      if (next.error && next.error !== previous.error) {
        options?.onError?.(next)
      }

      if (next.ended && !previous.ended) {
        options?.onEnded?.(next)
        if (
          options?.loop &&
          options.playing !== false &&
          playbackRequests === playbackBeforeReport
        ) {
          send?.('play')
        }
      }
    },
  }

  return session
}

function MountedVideoSurface({
  Host,
  connect,
  report,
  ...props
}: VideoSurfaceProps & { Host: ComponentType<VideoSurfaceProps> }) {
  // Each mount owns its callbacks, even when the source session survives a detach.
  const callbacks = useMemo(() => {
    let attached = true
    let connected = false

    return {
      connect(send: Parameters<VideoSurfaceProps['connect']>[0]) {
        if (send) {
          attached = true
          connected = true
        } else {
          attached = false
          if (!connected) {
            return
          }

          connected = false
        }

        connect(send)
      },
      report(update: Partial<VideoState>) {
        if (attached) {
          report(update)
        }
      },
    }
  }, [connect, report])

  useLayoutEffect(() => () => callbacks.connect(null), [callbacks])

  return <Host {...props} {...callbacks} />
}

/**
 * Create a source-scoped playback controller and render its surface in your layout.
 *
 * @featured
 */
export function useVideo(options: VideoOptions): VideoController {
  const { capabilities, Host } = options.adapter ?? getHost()
  const { src, playing } = options
  const [load, setLoad] = useState(0)
  // A new source must never receive a late event from the previous host.
  const session = useMemo(() => createSession(options), [src, Host, load])
  const state = useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.snapshot,
  )

  const [localMuted, setLocalMuted] = useState(false)
  // A retained handle must see mute requests before React commits the new state.
  const requestedMute = useRef(localMuted)
  const muted = capabilities.mute && (options.muted ?? localMuted)

  useLayoutEffect(() => {
    session.configure(options)
  }, [session, options])

  useLayoutEffect(() => () => session.disconnect(), [session])

  useEffect(() => session.start(), [session])

  useEffect(() => {
    if (playing !== undefined) {
      session.command(playing ? 'play' : 'pause')
    }
  }, [session, playing])

  const requestPlaying = (next: boolean) => {
    if (capabilities.playback) {
      session.requestPlaying(next)
    }
  }

  return {
    state,
    muted,
    capabilities,
    play: () => requestPlaying(true),
    pause: () => requestPlaying(false),
    seekTo(position) {
      if (
        src &&
        capabilities.playback &&
        session.configuration() &&
        Number.isFinite(position)
      ) {
        session.command(
          'seek',
          seekPosition(position, session.snapshot().duration),
        )
      }
    },
    currentTime: () => session.snapshot().position,
    duration: () => session.snapshot().duration,
    setMuted(next) {
      const current = session.configuration()

      if (
        !current ||
        !capabilities.mute ||
        next === (current.muted ?? requestedMute.current)
      ) {
        return
      }

      if (current.muted === undefined) {
        requestedMute.current = next
        setLocalMuted(next)
      }

      current.onMutedChange?.(next)
    },
    reload() {
      if (src && capabilities.playback && session.configuration()) {
        setLoad((revision) => revision + 1)
      }
    },
    surface: src ? (
      <MountedVideoSurface
        Host={Host}
        key={`${load}:${src}`}
        src={src}
        poster={options.poster}
        fit={options.fit ?? 'contain'}
        muted={muted}
        label={options.label ?? 'Video'}
        style={options.surfaceStyle}
        connect={session.connect}
        report={session.report}
      />
    ) : options.poster ? (
      <Poster
        src={options.poster}
        label={options.label ?? 'Video'}
        fit={options.fit ?? 'contain'}
        style={options.surfaceStyle}
      />
    ) : null,
  }
}

/** Props for the optional default transport. */
export interface VideoControlsProps {
  /** Controller for the displayed source. */
  player: VideoController
  /** Class for the controls container. */
  className?: string
  /** Classes for the shared seek track, fill, and thumb on web and desktop. */
  classNames?: Partial<Record<VideoControlsPart, string>>
  /** Inline styles for the controls container. */
  style?: CSSProperties
  /** Override individual visible and accessible labels. */
  labels?: Partial<VideoControlLabels>
  /** Format elapsed time, duration, and supported slider value text from milliseconds. */
  formatTime?: (milliseconds: number) => string
}

/** Seek slider parts that accept caller-supplied CSS classes. */
export type VideoControlsPart = 'seekTrack' | 'seekFill' | 'seekThumb'

/** Visible button text and accessible transport names. */
export interface VideoControlLabels {
  /** Accessible name for the control group. */
  group: string
  /** Start or resume playback. */
  play: string
  /** Pause playback. */
  pause: string
  /** Seek backward by five seconds. */
  back: string
  /** Seek forward by five seconds. */
  forward: string
  /** Accessible slider name. Its numeric value is in seconds. */
  seek: string
  /** Stable label for the mute toggle. Its pressed state indicates mute. */
  mute: string
  /** Reload the current source after a playback failure. */
  retry: string
  /** Displayed duration when the host does not know it. */
  unknownDuration: string
}

const defaultLabels: VideoControlLabels = {
  group: 'Video controls',
  play: 'Play',
  pause: 'Pause',
  back: 'Back 5 seconds',
  forward: 'Forward 5 seconds',
  seek: 'Seek in seconds',
  mute: 'Mute',
  retry: 'Retry',
  unknownDuration: '–',
}

function timeLabel(ms: number) {
  const seconds = Math.floor(ms / 1000)

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function VideoSeekSlider({
  player,
  label,
  formatTime,
  classNames,
}: {
  player: VideoController
  label: string
  formatTime?: (milliseconds: number) => string
  classNames?: VideoControlsProps['classNames']
}) {
  const { duration, position, ready } = player.state
  const sliderPosition = Math.min(position, duration)
  const valueText = formatTime?.(sliderPosition)
  const system = One.platform === 'ios' || One.platform === 'android'
  const max = duration > 0 ? duration / 1000 : 1
  // Make the last step land on the exact end even for fractional durations.
  const step = duration > 0 ? max / Math.ceil(duration / 100) : 0.1

  return (
    <Slider.Root
      aria-label={label}
      {...(system && valueText !== undefined
        ? { 'aria-valuetext': valueText }
        : {})}
      data-video-control="seek"
      min={0}
      max={max}
      step={step}
      largeStep={5}
      value={sliderPosition / 1000}
      disabled={!ready || duration <= 0}
      onValueChange={(seconds) => {
        const atEnd = max - seconds <= Number.EPSILON * max * 4

        player.seekTo(atEnd ? duration : seconds * 1000)
      }}
      style={{ width: 148 }}
    >
      <Slider.Control
        style={{
          display: 'flex',
          alignItems: 'center',
          height: 32,
          marginInline: system ? 0 : 10,
        }}
      >
        {system ? (
          <Slider.Track>
            <Slider.Indicator />
            <Slider.Thumb />
          </Slider.Track>
        ) : (
          <Slider.Track
            className={cx(styles.seekTrack, classNames?.seekTrack)}
            style={{
              width: '100%',
              height: 4,
              borderRadius: 2,
            }}
          >
            <Slider.Indicator
              className={cx(styles.seekFill, classNames?.seekFill)}
              style={{
                height: '100%',
                borderRadius: 2,
              }}
            />
            <Slider.Thumb
              className={cx(styles.seekThumb, classNames?.seekThumb)}
              aria-label={label}
              {...(valueText === undefined
                ? {}
                : { 'aria-valuetext': valueText })}
              style={{
                top: -7,
                width: 18,
                height: 18,
                borderRadius: 9,
              }}
            />
          </Slider.Track>
        )}
      </Slider.Control>
    </Slider.Root>
  )
}

/** Settings for showing and hiding an app-owned transport. */
export interface VideoControlVisibilityOptions {
  /** Observed playback state. Paused playback always shows the controls. */
  playing: boolean
  /** Milliseconds before hiding while playing. Use zero to require an explicit toggle. */
  hideAfter?: number
  /** Keep visible controls on screen during focus, scrubbing, or other interaction. */
  interacting?: boolean
}

/** Visibility and actions for an app-owned transport. */
export interface VideoControlVisibility {
  /** Whether the app should show the transport. */
  visible: boolean
  /** Show the transport, or hide it if already visible and playing. */
  toggle(): void
}

/** Keep paused controls visible and optionally hide playing controls after a delay. */
export function useVideoControlVisibility({
  playing,
  hideAfter = 2500,
  interacting = false,
}: VideoControlVisibilityOptions): VideoControlVisibility {
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    if (!playing) {
      setHidden(false)
      return
    }

    if (
      hidden ||
      interacting ||
      !Number.isFinite(hideAfter) ||
      hideAfter <= 0
    ) {
      return
    }

    const timer = setTimeout(() => setHidden(true), hideAfter)

    return () => clearTimeout(timer)
  }, [playing, hidden, interacting, hideAfter])

  return {
    visible: !playing || !hidden,
    toggle: () => setHidden((value) => playing && !value),
  }
}

/**
 * Accessible play, pause, seek, time, and mute controls for a controller.
 *
 * @featured
 */
export function VideoControls({
  player,
  className,
  style,
  classNames,
  labels,
  formatTime,
}: VideoControlsProps) {
  const { state } = player
  const displayTime = formatTime ?? timeLabel
  const text = { ...defaultLabels, ...labels }
  const canSeek = state.ready && state.duration > 0
  const canPlay = player.capabilities.playback && (state.loading || state.ready)

  return (
    <fieldset
      aria-label={text.group}
      className={className}
      style={{
        display: 'flex',
        border: 0,
        margin: 0,
        padding: 0,
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
        ...style,
      }}
    >
      <button
        type="button"
        data-video-control="playback"
        disabled={!canPlay}
        onClick={state.playing ? player.pause : player.play}
      >
        {state.playing ? text.pause : text.play}
      </button>
      <button
        type="button"
        data-video-control="back"
        disabled={!canSeek || state.position <= 0}
        onClick={() => player.seekTo(state.position - 5000)}
      >
        {text.back}
      </button>
      <VideoSeekSlider
        player={player}
        label={text.seek}
        formatTime={formatTime}
        classNames={classNames}
      />
      <button
        type="button"
        data-video-control="forward"
        disabled={!canSeek || state.position >= state.duration}
        onClick={() => player.seekTo(state.position + 5000)}
      >
        {text.forward}
      </button>
      <span data-video-control="time">
        {displayTime(state.position)} /{' '}
        {state.duration ? displayTime(state.duration) : text.unknownDuration}
      </span>
      {player.capabilities.mute && (
        <button
          type="button"
          data-video-control="mute"
          aria-pressed={player.muted}
          onClick={() => player.setMuted(!player.muted)}
        >
          {text.mute}
        </button>
      )}
      {state.error && (
        <span role="status" data-video-control="error">
          {state.error}
        </span>
      )}
      {state.error && player.capabilities.playback && (
        <button
          type="button"
          data-video-control="retry"
          onClick={player.reload}
        >
          {text.retry}
        </button>
      )}
    </fieldset>
  )
}

/** Convenience player props with optional replacement transport. */
export interface VideoProps extends VideoOptions {
  /** Custom transport, or false to omit the shared controls. */
  controls?: false | ((player: VideoController) => ReactNode)
  /** Container class. */
  className?: string
  /** Container style. */
  style?: CSSProperties
  /** Imperative handle for the current source. */
  videoRef?: Ref<VideoHandle>
}

/**
 * Render the host surface and default or app-owned controls.
 *
 * @featured
 */
export function Video({
  controls,
  className,
  style,
  videoRef,
  ...options
}: VideoProps) {
  const player = useVideo(options)

  useImperativeHandle(videoRef, () => player, [player])
  return (
    <div className={className} style={style}>
      {player.surface}
      {typeof controls === 'function'
        ? controls(player)
        : controls !== false && <VideoControls player={player} />}
    </div>
  )
}
