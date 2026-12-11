import type { VideoSurfaceProps } from 'onyxia/video/host-types.js'

type PosterProps = Pick<VideoSurfaceProps, 'fit' | 'label' | 'style'> & {
  src: string
}

export function Poster({ src, fit, label, style }: PosterProps) {
  return (
    <img
      src={src}
      alt={label}
      style={{
        display: 'block',
        width: '100%',
        height: '100%',
        objectFit: fit,
        ...style,
      }}
    />
  )
}
