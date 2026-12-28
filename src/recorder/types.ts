/** The lifecycle of the current recording take. */
export type RecorderState =
  | 'idle'
  | 'starting'
  | 'recording'
  | 'paused'
  | 'limited'
  | 'finalizing'
  | 'interrupted'
  | 'error'

/** Microphone authorization or host availability. */
export type RecorderPermissionState =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'unavailable'
  | 'unsupported'

/** Stable failure categories exposed by the recorder. */
export type RecorderErrorCode =
  | 'unsupported'
  | 'permission-denied'
  | 'microphone-unavailable'
  | 'invalid-state'
  | 'invalid-options'
  | 'capture-failed'
  | 'empty-recording'
  | 'disposed'

/** Error from a recorder operation. */
export class RecorderError extends Error {
  /** Create an error with a machine-readable code and optional cause. */
  constructor(
    /** Failure category. */
    readonly code: RecorderErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'RecorderError'
  }
}

/** Host support and behavior that callers can check before recording. */
export type RecorderCapabilities = {
  /** Whether this host can capture microphone PCM. */
  supported: boolean
  /** Whether a take can be paused and resumed. */
  pause: boolean
  /** Whether snapshots include a microphone level from 0 to 1. */
  metering: boolean
  /** Whether start or permission prompts need a user gesture. */
  userGestureRequired: boolean
  /** Recording continues in the background, pauses, or is unsupported. */
  background: 'continues' | 'pauses' | 'unsupported'
  /** Why capture is unavailable or limited. */
  reason?: string
}

/** Requested PCM format. Defaults to 44100 Hz and mono. */
export type RecorderOptions = {
  /** Requested sample rate in samples per second. */
  sampleRate?: number
  /** Requested channel count. */
  channels?: 1 | 2
  /** Stop collecting samples after this many seconds of audio. Call stop to finalize. */
  maxDurationSeconds?: number
}

/** Finished 16-bit little-endian PCM WAV take. The caller owns `path` if present. */
export type RecordingResult = {
  /** WAV media type. */
  mimeType: 'audio/wav'
  /** Complete RIFF/WAVE file. */
  bytes: Uint8Array
  /** Recorded seconds, excluding pauses. */
  durationSeconds: number
  /** Actual sample rate written to the WAV. */
  sampleRate: number
  /** Actual channel count written to the WAV. */
  channels: number
  /** Optional app-private file URI. Caller must delete it when no longer needed. */
  path?: string
}

/** Finished file-backed WAV. The caller owns the cache file and must delete it. */
export type FileRecordingResult = Omit<RecordingResult, 'bytes' | 'path'> & {
  /** App-private cache URI of the finalized WAV. */
  path: string
}

/** Read-only view of the open take and current microphone status. */
export type RecorderSnapshot = {
  /** Current lifecycle state. */
  state: RecorderState
  /** Most recently observed microphone permission state. */
  permission: RecorderPermissionState
  /** Captured seconds, excluding pauses. */
  durationSeconds: number
  /** Input level from 0 to 1, or null when not metering. */
  meterLevel: number | null
  /** Failure associated with `state === 'error'`. */
  error?: RecorderError
}

/** An independently owned microphone recorder. Dispose it when finished. */
export interface AudioRecorder<Result = RecordingResult> {
  /** Inspect the active host's recording behavior. */
  capabilities(): RecorderCapabilities
  /** Read the latest recorder state. */
  snapshot(): RecorderSnapshot
  /** Subscribe to state, duration, meter, and permission changes. */
  subscribe(listener: (snapshot: RecorderSnapshot) => void): () => void
  /** Ask for microphone access when needed. */
  requestPermission(): Promise<RecorderPermissionState>
  /** Open a new take. */
  start(options?: RecorderOptions): Promise<void>
  /** Pause the open take. */
  pause(): Promise<void>
  /** Resume a paused take or retry after an interruption clears. */
  resume(): Promise<void>
  /** Discard the current take and start a new one. */
  restart(options?: RecorderOptions): Promise<void>
  /** Finalize the take and return its WAV output. */
  stop(): Promise<Result>
  /** Discard the current take and its temporary resources. */
  cancel(): Promise<void>
  /** Release the microphone and listeners. A disposed recorder cannot be reused. */
  dispose(): void
}
