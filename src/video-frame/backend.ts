import { One } from 'one'
import type { VideoFrame, VideoFrameOptions } from 'onyxia/video-frame/types.js'
import { VideoFrameError } from 'onyxia/video-frame/types.js'

export async function extractFrame(options: VideoFrameOptions): Promise<VideoFrame> {
  if (One.platform === 'web') {
    const { extractWebFrame } = await import('onyxia/video-frame/web.js')

    return extractWebFrame(options)
  }

  throw new VideoFrameError(
    'unsupported',
    `Video frame extraction is unavailable on ${One.platform}`,
  )
}
