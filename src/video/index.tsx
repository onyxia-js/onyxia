import type { One } from 'one'
import {
  proxy,
  readonly,
  snapshot,
  useSnapshot,
  type Snapshot,
  type ReadonlyProxy,
} from 'onyxia/valtio/index.js'

import { cx } from 'onyxia/cx/index.js'
import { Slider as OnyxiaSlider } from 'onyxia/controls/widgets.js'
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
} from 'react'

import { getHost } from 'onyxia/video/host.js'
import type { VideoCommand, VideoSurfaceProps } from 'onyxia/video/host-types.js'
import { Poster } from 'onyxia/video/poster.js'
import { initial, seekPosition, type VideoState } from 'onyxia/video/session.js'
import styles from './video.module.css'

type CSSProperties = One.CSSProperties

export type { VideoCommand, VideoSurfaceProps } from 'onyxia/video/host-types.js'
export type { VideoState } from 'onyxia/video/session.js'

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
  /** Bind a seconds-based slider to the playback snapshot, including the exact end of fractional clips. */
  getSeekProps(
    state: Snapshot<Pick<VideoState, 'duration' | 'position' | 'ready'>>,
    formatTime?: (milliseconds: number) => string,
  ): {
    min: number
    max: number
    step: number
    largeStep: number
    value: number
    format: (seconds: number) => string
    disabled: boolean
    onValueChange: (seconds: number) => void
  }
  /** Live playback state and effective mute setting. Read with useSnapshot in React. */
  readonly state$: ReadonlyProxy<VideoState & { readonly muted: boolean }>
  /** Features implemented by the current host. */
  capabilities: VideoCapabilities
  /** Render this node once to attach the host player. Commands can be issued before attachment. */
  surface: ReactNode
}

function createSession(initialOptions: VideoOptions, muted: boolean) {
  const state = proxy({ ...initial, loading: !!initialOptions.src, muted })
  let options: VideoOptions | undefined = initialOptions
  let send: ((kind: VideoCommand, position?: number) => void) | null = null
  let playbackRequests = 0
  let wasAttached = false
  let readyReported = false
  const pending = new Map<'seek' | 'playback', [kind: VideoCommand, position?: number]>()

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
    state$: readonly(state),
    setMuted(muted: boolean) {
      state.muted = muted
    },
    configuration: () => options,
    start() {
      if (options?.autoPlay && options.playing === undefined && playbackRequests === 0) {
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
        Object.assign(state, initial)
        readyReported = false
        return
      }

      const reattach = wasAttached && !send

      wasAttached = true
      send = next

      const restorePlaying = reattach && options?.playing !== undefined && !pending.has('playback')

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

      const previous = snapshot(state)
      const playbackBeforeReport = playbackRequests
      const next = {
        ...previous,
        ...update,
        frameReady: previous.frameReady || update.frameReady === true,
        started: previous.started || update.started === true,
      }

      if (
        Object.keys(update).every((key) =>
          Object.is(next[key as keyof VideoState], previous[key as keyof VideoState]),
        )
      ) {
        return
      }

      Object.assign(state, next)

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
  state$,
  connect,
  report,
  ...props
}: Omit<VideoSurfaceProps, 'muted'> & {
  state$: VideoController['state$']
  Host: ComponentType<VideoSurfaceProps>
}) {
  const { muted } = useSnapshot(state$)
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

  return <Host {...props} {...callbacks} muted={muted} />
}

/**
 * Create a source-scoped playback controller. Render its surface once and subscribe to player.state$ with useSnapshot in each control.
 *
 * @featured
 */
export function useVideo(options: VideoOptions): VideoController {
  const { capabilities, Host } = options.adapter ?? getHost()
  const { src, playing } = options
  const [load, setLoad] = useState(0)
  const localMuted = useRef(false)
  const muted = capabilities.mute && (options.muted ?? localMuted.current)
  // A new source must never receive a late event from the previous host.
  const session = useMemo(() => createSession(options, muted), [src, Host, load])

  useLayoutEffect(() => {
    session.setMuted(capabilities.mute && (options.muted ?? localMuted.current))
    session.configure(options)
  }, [session, options, capabilities.mute])

  useLayoutEffect(() => () => session.disconnect(), [session])

  useEffect(() => session.start(), [session])

  useEffect(() => {
    if (playing !== undefined) {
      session.command(playing ? 'play' : 'pause')
    }
  }, [session, playing])

  const { poster, fit, label, surfaceStyle } = options

  return useMemo<VideoController>(() => {
    const requestPlaying = (next: boolean) => {
      if (capabilities.playback) {
        session.requestPlaying(next)
      }
    }

    function seekTo(position: number) {
      if (src && capabilities.playback && session.configuration() && Number.isFinite(position)) {
        session.command('seek', seekPosition(position, session.state$.duration))
      }
    }

    return {
      state$: session.state$,
      capabilities,
      play: () => requestPlaying(true),
      pause: () => requestPlaying(false),
      seekTo,
      getSeekProps(state, formatTime) {
        const { duration, position, ready } = state
        const sliderPosition = Math.min(position, duration)
        const max = duration > 0 ? duration / 1000 : 1
        // Make the last step land on the exact end even for fractional durations.
        const step = duration > 0 ? max / Math.ceil(duration / 100) : 0.1

        return {
          min: 0,
          max,
          step,
          largeStep: 5,
          value: sliderPosition / 1000,
          format: (seconds: number) => formatTime?.(seconds * 1000) ?? timeLabel(seconds * 1000),
          disabled: !ready || duration <= 0,
          onValueChange: (seconds: number) => {
            const atEnd = max - seconds <= Number.EPSILON * max * 4

            seekTo(atEnd ? duration : seconds * 1000)
          },
        }
      },
      currentTime: () => session.state$.position,
      duration: () => session.state$.duration,
      setMuted(next) {
        const current = session.configuration()

        if (!current || !capabilities.mute || next === (current.muted ?? localMuted.current)) {
          return
        }

        if (current.muted === undefined) {
          localMuted.current = next
          session.setMuted(next)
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
          poster={poster}
          fit={fit ?? 'contain'}
          state$={session.state$}
          label={label ?? 'Video'}
          style={surfaceStyle}
          connect={session.connect}
          report={session.report}
        />
      ) : poster ? (
        <Poster src={poster} label={label ?? 'Video'} fit={fit ?? 'contain'} style={surfaceStyle} />
      ) : null,
    }
  }, [session, capabilities, Host, load, src, poster, fit, label, surfaceStyle])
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
  /** Replace button text with icons while retaining accessible labels. Use muted when sound is off. */
  icons?: Partial<
    Record<'play' | 'pause' | 'back' | 'forward' | 'mute' | 'muted' | 'retry', ReactNode>
  >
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
  seek,
  label,
  classNames,
}: {
  seek: ReturnType<VideoController['getSeekProps']>
  label: string
  classNames?: VideoControlsProps['classNames']
}) {
  return (
    <OnyxiaSlider
      aria-label={label}
      data-video-control="seek"
      {...seek}
      style={{ width: 148 }}
      classNames={{
        track: cx(styles.seekTrack, classNames?.seekTrack),
        fill: cx(styles.seekFill, classNames?.seekFill),
        thumb: cx(styles.seekThumb, classNames?.seekThumb),
      }}
    />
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

    if (hidden || interacting || !Number.isFinite(hideAfter) || hideAfter <= 0) {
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

function VideoTimeline({
  player,
  text,
  icons,
  formatTime,
  classNames,
}: Pick<VideoControlsProps, 'player' | 'formatTime' | 'classNames' | 'icons'> & {
  text: VideoControlLabels
}) {
  const state = useSnapshot(player.state$)
  const displayTime = formatTime ?? timeLabel
  const canSeek = state.ready && state.duration > 0

  return (
    <>
      <button
        type="button"
        data-video-control="back"
        aria-label={text.back}
        disabled={!canSeek || state.position <= 0}
        onClick={() => player.seekTo(player.currentTime() - 5000)}
      >
        {icons?.back ?? text.back}
      </button>
      <VideoSeekSlider
        seek={player.getSeekProps(state, formatTime)}
        label={text.seek}
        classNames={classNames}
      />
      <button
        type="button"
        data-video-control="forward"
        aria-label={text.forward}
        disabled={!canSeek || state.position >= state.duration}
        onClick={() => player.seekTo(player.currentTime() + 5000)}
      >
        {icons?.forward ?? text.forward}
      </button>
      <span data-video-control="time">
        {displayTime(state.position)} /{' '}
        {state.duration ? displayTime(state.duration) : text.unknownDuration}
      </span>
    </>
  )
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
  icons,
  formatTime,
}: VideoControlsProps) {
  const state = useSnapshot(player.state$)
  const text = { ...defaultLabels, ...labels }
  const playback = state.playing ? 'pause' : 'play'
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
        aria-label={text[playback]}
        disabled={!canPlay}
        onClick={state.playing ? player.pause : player.play}
      >
        {icons?.[playback] ?? text[playback]}
      </button>
      <VideoTimeline
        player={player}
        text={text}
        icons={icons}
        formatTime={formatTime}
        classNames={classNames}
      />
      {player.capabilities.mute && (
        <button
          type="button"
          data-video-control="mute"
          aria-label={text.mute}
          aria-pressed={state.muted}
          onClick={() => player.setMuted(!player.state$.muted)}
        >
          {icons?.[state.muted ? 'muted' : 'mute'] ?? text.mute}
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
          aria-label={text.retry}
          onClick={player.reload}
        >
          {icons?.retry ?? text.retry}
        </button>
      )}
    </fieldset>
  )
}

/** Convenience player props with optional replacement transport. */
export interface VideoProps extends VideoOptions {
  /** Render a custom transport that subscribes with useSnapshot, or pass false to omit controls. */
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
export function Video({ controls, className, style, videoRef, ...options }: VideoProps) {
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
