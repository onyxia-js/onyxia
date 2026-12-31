import { extractVideoFrame, VideoFrameError } from 'onyxia/video-frame'

// Device regression for API 35. Bun's adapter tests mock the Kotlin module.
// In a One Android app using the built package, pass local file URLs for these clips.
// ffmpeg -f lavfi -i color=blue:s=720x1280:r=10:d=1 -c:v libx264 -movflags +faststart ordinary.mp4
// ffmpeg -f lavfi -i color=blue:s=720x1280:r=10:d=1 -c:v libx264 -movflags frag_keyframe+empty_moov -f mp4 pipe:1 > fragmented.mp4
// Repeat the second command with -bf 0 before -movflags for the zero-start variant.
export async function checkAndroidVideoFrames(
  ordinary: string,
  fragmented: string,
  noBFrames: string,
) {
  const frameAt = (uri: string, timeMs: number) =>
    extractVideoFrame({ source: { uri }, timeMs, maxWidth: 320, maxHeight: 320 })

  for (const uri of [ordinary, fragmented, noBFrames]) {
    for (const timeMs of [0, 500]) {
      const { bytes, width, height, mimeType } = await frameAt(uri, timeMs)

      if (
        width !== 180 ||
        height !== 320 ||
        mimeType !== 'image/jpeg' ||
        bytes[0] !== 0xff ||
        bytes[1] !== 0xd8
      ) {
        throw new Error(`Expected a 180×320 JPEG at ${timeMs} ms`)
      }
    }
  }

  for (const timeMs of [1000, 1001]) {
    try {
      await frameAt(ordinary, timeMs)
    } catch (error) {
      if (error instanceof VideoFrameError && error.code === 'time-out-of-range') {
        continue
      }

      throw error
    }

    throw new Error(`Expected time-out-of-range at ${timeMs} ms`)
  }
}
