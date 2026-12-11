import type { CameraHandle } from 'one'
import type { Camera } from 'one/ui'
import type { ComponentProps } from 'react'

/**
 * Props accepted by One's `Camera` view, including its current host-specific behavior.
 *
 * @platform ios android web
 */
export type CameraProps = ComponentProps<typeof Camera>

/**
 * Camera recording lifecycle states exposed by a recording session.
 *
 * @platform ios android web
 */
export type CameraSessionState =
  | 'idle'
  | 'starting'
  | 'recording'
  | 'stopping'
  | 'completed'
  | 'failed'
  | 'disposed'

/**
 * Read-only state for an Onyxia camera recording session.
 *
 * @platform ios android web
 */
export interface CameraSessionSnapshot {
  /** Current recording lifecycle state. */
  readonly state: CameraSessionState
  /** Wall-clock seconds since One confirmed recording startup; host interruptions are not excluded. */
  readonly elapsedSeconds: number
  /** Most recent completed recording. */
  readonly recording?: CameraRecording
  /** Failure from the latest start or stop operation. */
  readonly error?: Error
}

/**
 * Video metadata returned by One when it finishes a camera recording.
 *
 * @platform ios android web
 */
export type CameraRecording = Awaited<ReturnType<CameraHandle['stopRecording']>>

/**
 * Options accepted by One when a recording starts.
 *
 * @platform ios android web
 */
export interface CameraSessionStartOptions {
  /** Include microphone audio. Configure microphone access in the One app first. */
  audio?: boolean
}

/**
 * A recording controller attached to a mounted One camera handle.
 *
 * @platform ios android web
 */
export interface CameraSession {
  /** Read the latest state without subscribing. */
  snapshot(): CameraSessionSnapshot
  /** Subscribe to state and elapsed-time updates. The listener receives the current snapshot immediately. */
  subscribe(listener: (snapshot: CameraSessionSnapshot) => void): () => void
  /** Start a take. Resolves when One confirms that recording has started. */
  startRecording(options?: CameraSessionStartOptions): Promise<void>
  /** Stop the current take. Concurrent calls share one finalization promise. */
  stopRecording(): Promise<CameraRecording>
  /** Return a completed or failed session to idle for another take. */
  reset(): void
  /** Stop an active take, then release session updates and listeners. */
  dispose(): Promise<void>
}
