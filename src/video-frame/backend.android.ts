import { nativeFrame } from './native-result.js'
import { VideoFrameAndroid } from './native/android/VideoFrameAndroid.kt'
import type { VideoFrame, VideoFrameOptions, VideoFrameSource } from 'onyxia/video-frame/types.js'
import { VideoFrameError } from 'onyxia/video-frame/types.js'

function localPath(source: VideoFrameSource): string {
  if ('uri' in source) {
    // Accept file:/path and file:///path without letting a URL parser normalize an authority.
    const match = /^file:(?:\/\/)?(\/[^/].*)$/i.exec(source.uri)

    if (match && !/[?#\\\u0000-\u001f]|%2f/i.test(source.uri)) {
      try {
        const path = decodeURIComponent(match[1])

        if (!/[\0\\]/.test(path)) {
          return path
        }
      } catch {
        // Malformed percent escape or invalid UTF-8.
      }
    }
  }

  throw new VideoFrameError('invalid-argument', 'An absolute local file URL is required')
}

export async function extractFrame(options: VideoFrameOptions): Promise<VideoFrame> {
  const { source, signal, timeMs, maxWidth, maxHeight, quality = 0.85 } = options
  const path = localPath(source)
  let result

  try {
    result = await VideoFrameAndroid.extract(path, timeMs, maxWidth, maxHeight, quality)
  } catch (cause) {
    if (signal?.aborted) {
      throw new DOMException('Extraction aborted', 'AbortError')
    }

    throw new VideoFrameError('decode-failed', 'Video frame extraction failed', { cause })
  }

  return nativeFrame(result, signal)
}
