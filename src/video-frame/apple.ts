import type {
  VideoFrame,
  VideoFrameErrorCode,
  VideoFrameOptions,
} from 'onyxia/video-frame/types.js'

import { VideoFrameError } from 'onyxia/video-frame/types.js'
import { OnyxiaVideoFrame } from './native/OnyxiaVideoFrame/VideoFrame.swift'

export async function extractAppleFrame(
  options: VideoFrameOptions,
): Promise<VideoFrame> {
  if (!('uri' in options.source) || !options.source.uri.startsWith('file:')) {
    throw new VideoFrameError(
      'invalid-argument',
      'A local file URL is required',
    )
  }

  const result = await OnyxiaVideoFrame.extract(
    options.source.uri,
    options.timeMs,
    options.maxWidth,
    options.maxHeight,
    options.quality ?? 0.85,
  )

  if (options.signal?.aborted) {
    throw new DOMException('Extraction aborted', 'AbortError')
  }

  if (result.code !== 'ok') {
    const code: VideoFrameErrorCode =
      result.code === 'source-unavailable' ||
      result.code === 'time-out-of-range' ||
      result.code === 'encode-failed'
        ? result.code
        : 'decode-failed'

    throw new VideoFrameError(code, `Video frame extraction failed: ${code}`)
  }

  return {
    bytes: result.bytes,
    mimeType: 'image/jpeg',
    width: result.width,
    height: result.height,
    actualTimeMs: result.actualTimeMs,
  }
}
