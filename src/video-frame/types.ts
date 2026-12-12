/** A readable local video. Blob inputs are available only in browsers. */
export type VideoFrameSource = { uri: string } | { blob: Blob }

/** Options for extracting one orientation-corrected JPEG. */
export interface VideoFrameOptions {
  /** Finalized source video, which must remain readable until the operation settles. */
  source: VideoFrameSource
  /** Requested position in milliseconds. */
  timeMs: number
  /** Maximum output width in pixels. */
  maxWidth: number
  /** Maximum output height in pixels. */
  maxHeight: number
  /** Output format. Defaults to JPEG. */
  format?: 'jpeg'
  /** JPEG quality from zero to one. Defaults to 0.85. */
  quality?: number
  /** Cancel the request and discard a late result. */
  signal?: AbortSignal
}

/** Encoded image bytes and dimensions after applying the video's orientation. */
export interface VideoFrame {
  /** Caller-owned JPEG bytes. */
  bytes: Uint8Array
  /** Image media type. */
  mimeType: 'image/jpeg'
  /** Encoded width in pixels. */
  width: number
  /** Encoded height in pixels. */
  height: number
  /** Actual decoded frame time, when the host can report it reliably. */
  actualTimeMs?: number
}

/** Stable categories for extraction failures. */
export type VideoFrameErrorCode =
  | 'unsupported'
  | 'invalid-argument'
  | 'source-unavailable'
  | 'time-out-of-range'
  | 'decode-failed'
  | 'encode-failed'

/** An extraction failure; cancellation instead rejects with an AbortError. */
export class VideoFrameError extends Error {
  /** Stable failure category. */
  readonly code: VideoFrameErrorCode

  constructor(
    code: VideoFrameErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = 'VideoFrameError'
    this.code = code
  }
}
