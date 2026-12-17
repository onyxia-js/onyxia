/** Source for a Lottie JSON composition. */
export type LottieSource =
  | { /** URL of the JSON file. */ url: string }
  | {
      /** Parsed JSON object or serialized JSON. */
      data: object | string
    }

/** How the composition fits the rendering surface. */
export type LottieFit = 'contain' | 'cover' | 'fill'

/** Lifecycle and playback state. */
export interface LottieState {
  /** Current lifecycle phase. */
  status: 'idle' | 'loading' | 'ready' | 'ended' | 'error'
  /** Composition duration in milliseconds. */
  duration: number
  /** Normalized position from zero to one. */
  progress: number
  /** Whether playback is running. */
  playing: boolean
  /** Failure details when status is error. */
  error?: Error
}

/** Commands an engine implements for a loaded composition. */
export interface LottiePlayer {
  /** Apply the current fit, rate, and loop settings. */
  configure(options: { fit: LottieFit; speed: number; loop: boolean }): void
  /** Start or resume playback. */
  play(): void
  /** Pause without moving the playhead. */
  pause(): void
  /** Set the normalized playhead without changing playback intent. */
  seek(progress: number): void
  /** Release the surface, engine, and listeners. */
  destroy(): void
}

/** Connect a rendering surface and source to a player. Honor abort during setup and release resources on rejection. */
export type LottieEngine<Host> = (options: {
  /** Host supplied by the application. */
  host: Host
  /** Composition to load. */
  source: LottieSource
  /** Aborts a superseded or unmounted session. */
  signal: AbortSignal
  /** Report playhead updates after setup. */
  onProgress(progress: number): void
  /** Report natural completion of finite playback. */
  onEnded(): void
  /** Report a terminal failure after setup. */
  onError(error: Error): void
}) => Promise<{
  /** Loaded player. */
  player: LottiePlayer
  /** Duration in milliseconds. */
  duration: number
}>

/** Inputs for the headless playback hook. */
export interface LottieOptions {
  /** Composition to load. Omit to clear the player. */
  source?: LottieSource
  /** Change this key to reload the same source, for example after a failure. */
  reloadKey?: string | number
  /** Start each composition automatically. Defaults to true. */
  autoPlay?: boolean
  /** Override play/pause intent. */
  playing?: boolean
  /** Seek when this normalized value changes, including on load. */
  progress?: number
  /** Positive playback rate. Defaults to one. */
  speed?: number
  /** Repeat indefinitely. Defaults to false. */
  loop?: boolean
  /** Composition fitting. Defaults to contain. */
  fit?: LottieFit
  /** Called when the composition is ready with duration in milliseconds. */
  onLoaded?(duration: number): void
  /** Called on each reported change of normalized position. */
  onProgress?(progress: number): void
  /** Called on natural completion. */
  onEnded?(): void
  /** Called on terminal failure. */
  onError?(error: Error): void
}

/** Headless state and commands for a Lottie surface. */
export interface LottieController<Host> {
  /** Render inside the attached host. Empty for engines that draw directly into their host. */
  surface: import('react').ReactNode
  /** Callback ref or setter for the engine host. */
  attach(host: Host | null): void
  /** Current playback state. */
  state: LottieState
  /** Play or replay in uncontrolled mode. */
  play(): void
  /** Pause in uncontrolled mode. */
  pause(): void
  /** Reset to the start and pause in uncontrolled mode. */
  stop(): void
  /** Seek to a normalized position. */
  seek(progress: number): void
}
