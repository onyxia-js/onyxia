import type { VideoFrame, VideoFrameOptions } from 'onyxia/video-frame/types.js'

import { VideoFrameError } from 'onyxia/video-frame/types.js'
import { nativeFrame } from './native-result.js'
import { OnyxiaVideoFrame } from './native/OnyxiaVideoFrame/VideoFrame.swift'

export async function extractAppleFrame(options: VideoFrameOptions): Promise<VideoFrame> {
  if (!('uri' in options.source) || !options.source.uri.startsWith('file:')) {
    throw new VideoFrameError('invalid-argument', 'A local file URL is required')
  }

  const result = await OnyxiaVideoFrame.extract(
    options.source.uri,
    options.timeMs,
    options.maxWidth,
    options.maxHeight,
    options.quality ?? 0.85,
  )

  return nativeFrame(result, options.signal)
}
