type CSSProperties = One.CSSProperties

import type { VideoFit } from 'onyxia/video/index.js'
import type { VideoState } from 'onyxia/video/session.js'

/** A playback command accepted by a video surface. */
export type VideoCommand = 'play' | 'pause' | 'seek'
/** Inputs to an app-provided video surface. */
export interface VideoSurfaceProps {
  /** Resolved source URL for this mounted surface. */
  src: string
  /** Optional poster URL for the source. */
  poster?: string
  /** Requested content fit. */
  fit: VideoFit
  /** Effective mute setting for this adapter. */
  muted: boolean
  /** Accessible name for the media surface. */
  label: string
  /** App-provided styles for the surface. */
  style?: CSSProperties
  /** Publish a patch to the observed state while mounted. Times are in milliseconds. */
  report: (update: Partial<VideoState>) => void
  /** Attach a command receiver in a layout effect and detach it with null on cleanup. */
  connect: (
    send: ((kind: VideoCommand, position?: number) => void) | null,
  ) => void
}
