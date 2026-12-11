import { useEffect } from 'react'
import type { VideoSurfaceProps } from 'onyxia/video/host-types.js'
import { Poster } from 'onyxia/video/poster.js'

export const capabilities = {
  playback: false,
  mute: false,
  fill: false,
  nativeControls: false,
}

export function Host({ poster, fit, label, style, report }: VideoSurfaceProps) {
  useEffect(() => {
    report({
      loading: false,
      error: 'Embedded video is unavailable on this host',
    })
  }, [report])

  return poster ? (
    <Poster src={poster} fit={fit} label={label} style={style} />
  ) : null
}
