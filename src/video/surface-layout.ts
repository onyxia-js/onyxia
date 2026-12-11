import type { VideoFit } from 'onyxia/video/index.js'

export interface SurfaceSize {
  width: number
  height: number
}

export function fitSurface(
  frame: SurfaceSize,
  video: SurfaceSize,
  fit: VideoFit,
): One.CSSProperties {
  const scaleX = frame.width / video.width
  const scaleY = frame.height / video.height
  const contained = Math.min(scaleX, scaleY)
  const scale = fit === 'cover' ? Math.max(scaleX, scaleY) : contained
  const width = video.width * scale
  const height = video.height * scale

  return {
    position: 'absolute',
    left: (frame.width - width) / 2,
    top: (frame.height - height) / 2,
    width,
    height,
    transform:
      fit === 'fill'
        ? `scale(${scaleX / scale}, ${scaleY / scale})`
        : undefined,
  }
}
