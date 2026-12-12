import { One } from 'one'
import type { VideoFrame, VideoFrameOptions } from 'onyxia/video-frame/types.js'
import { VideoFrameError } from 'onyxia/video-frame/types.js'

export type {
  VideoFrame,
  VideoFrameOptions,
  VideoFrameSource,
} from 'onyxia/video-frame/types.js'

export { VideoFrameError } from 'onyxia/video-frame/types.js'

/** Extract a JPEG without changing or taking ownership of the source video. */
export async function extractVideoFrame(
  options: VideoFrameOptions,
): Promise<VideoFrame> {
  const {
    timeMs,
    maxWidth,
    maxHeight,
    quality = 0.85,
    format = 'jpeg',
    source,
    signal,
  } = options

  if (
    !source ||
    ('uri' in source
      ? typeof source.uri !== 'string' || !source.uri
      : !('blob' in source) || !(source.blob instanceof Blob)) ||
    format !== 'jpeg' ||
    !Number.isFinite(timeMs) ||
    timeMs < 0 ||
    !Number.isSafeInteger(maxWidth) ||
    maxWidth <= 0 ||
    !Number.isSafeInteger(maxHeight) ||
    maxHeight <= 0 ||
    !Number.isFinite(quality) ||
    quality < 0 ||
    quality > 1
  ) {
    throw new VideoFrameError('invalid-argument', 'Invalid video frame options')
  }

  if (signal?.aborted) {
    throw new DOMException('Extraction aborted', 'AbortError')
  }

  if (One.platform === 'web') {
    const { extractWebFrame } = await import('onyxia/video-frame/web.js')

    return extractWebFrame({ ...options, quality })
  }

  if (One.platform === 'ios' || One.platform === 'macos') {
    const { extractAppleFrame } = await import('onyxia/video-frame/apple.js')

    return extractAppleFrame({ ...options, quality })
  }

  throw new VideoFrameError(
    'unsupported',
    `Video frame extraction is unavailable on ${One.platform}`,
  )
}
