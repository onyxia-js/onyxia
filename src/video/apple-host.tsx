import { useCallback, useState } from 'react'
import type { VideoSurfaceProps } from 'onyxia/video/host-types.js'
import { fitSurface } from 'onyxia/video/surface-layout.js'
import { useSurfaceLayout } from 'onyxia/video/use-surface-layout.js'
import { capabilities, Host as DOMVideo } from 'onyxia/video/web-host.js'

export { capabilities }

export function Host({ style, ...props }: VideoSurfaceProps) {
  const { viewport, frame, video, onVideoSize } = useSurfaceLayout()
  const [played, setPlayed] = useState(false)
  const onPlaybackFrame = useCallback(() => setPlayed(true), [])

  return (
    <div
      ref={viewport}
      style={{
        width: '100%',
        height: '100%',
        ...style,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* One 3.2 can miss the native video link group in emitted JSX. */}
      <DOMVideo
        key="OneNativeVideoPlayer"
        {...props}
        poster={undefined}
        style={{
          ...(frame && video ? fitSurface(frame, video, props.fit) : undefined),
          pointerEvents: 'none',
        }}
        onVideoSize={onVideoSize}
        onPlaybackFrame={onPlaybackFrame}
      />
      {props.poster && !played && (
        <img
          src={props.poster}
          alt=""
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: props.fit,
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  )
}
