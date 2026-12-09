import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { VideoSurfaceProps } from "./host-types.ts";
import { fitSurface, type SurfaceSize } from "./apple-layout.ts";
import { Host as DOMVideo, capabilities } from "./web-host.tsx";

export { capabilities };

export function Host({ style, ...props }: VideoSurfaceProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<SurfaceSize>();
  const [video, setVideo] = useState<SurfaceSize>();
  const [played, setPlayed] = useState(false);
  const onVideoSize = useCallback((width: number, height: number) => {
    if (width > 0 && height > 0) setVideo({ width, height });
  }, []);
  const onPlaybackFrame = useCallback(() => setPlayed(true), []);

  useLayoutEffect(() => {
    const node = viewport.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setFrame({ width, height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={viewport}
      style={{
        width: "100%",
        height: "100%",
        ...style,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* One 3.2 can miss the native video link group in emitted JSX. */}
      <DOMVideo
        key="OneNativeVideoPlayer"
        {...props}
        poster={undefined}
        style={{
          ...(frame && video ? fitSurface(frame, video, props.fit) : undefined),
          pointerEvents: "none",
        }}
        onVideoSize={onVideoSize}
        onPlaybackFrame={onPlaybackFrame}
      />
      {props.poster && !played && (
        <img
          src={props.poster}
          alt=""
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: props.fit,
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
}
