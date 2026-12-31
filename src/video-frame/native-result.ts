import type { VideoFrame } from 'onyxia/video-frame/types.js'
import { VideoFrameError } from 'onyxia/video-frame/types.js'

type NativeResult = Omit<VideoFrame, 'mimeType'> & { code: string }

export function nativeFrame(result: NativeResult, signal?: AbortSignal): VideoFrame {
  if (signal?.aborted) {
    throw new DOMException('Extraction aborted', 'AbortError')
  }

  const { code, ...frame } = result

  if (code !== 'ok') {
    const failure =
      code === 'source-unavailable' || code === 'time-out-of-range' || code === 'encode-failed'
        ? code
        : 'decode-failed'

    throw new VideoFrameError(failure, `Video frame extraction failed: ${failure}`)
  }

  return { ...frame, mimeType: 'image/jpeg' }
}
