import * as android from "one/android";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { VideoCommand, VideoSurfaceProps } from "./host-types.ts";
import { nativeStatus } from "./session.ts";
import { fitSurface } from "./surface-layout.ts";
import { useSurfaceLayout } from "./use-surface-layout.ts";

export const capabilities = {
  playback: true,
  get mute() {
    return Reflect.get(android.Android.VideoPlayer, "supportsMuted") === true;
  },
  fill: true,
  nativeControls: false,
};

export function Host({
  src,
  poster,
  fit,
  muted,
  label,
  style,
  report,
  connect,
}: VideoSurfaceProps) {
  const { viewport, frame, video, onVideoSize } = useSurfaceLayout();
  const [queue, setQueue] = useState<
    { kind: VideoCommand; revision: number; position: number }[]
  >([]);
  const [ready, setReady] = useState(false);
  const [firstFrame, setFirstFrame] = useState(false);
  const revision = useRef(0);
  const [command, setCommand] = useState<(typeof queue)[number]>();
  const pending = queue[0];

  useLayoutEffect(() => {
    connect((kind, position = 0) => {
      const next = { kind, position, revision: ++revision.current };
      // Keep a seek followed by play in separate host commits even when
      // the caller sends both actions in the same React event.
      setQueue((previous) => {
        if (kind === "seek" && previous.at(-1)?.kind === "seek") {
          return [...previous.slice(0, -1), next];
        }
        return [...previous, next];
      });
    });
    return () => connect(null);
  }, [connect]);

  useEffect(() => {
    if (!ready || !pending) return;
    // Give the native view a render turn to observe each command revision.
    // Keep the last revision mounted when the queue becomes empty.
    const timer = setTimeout(() => {
      setCommand(pending);
      setQueue((previous) =>
        previous[0] === pending ? previous.slice(1) : previous,
      );
    }, 40);
    return () => clearTimeout(timer);
  }, [ready, pending]);

  const fillStyle =
    fit === "fill" && frame && video
      ? fitSurface(frame, video, fit)
      : undefined;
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
      <div style={{ width: "100%", height: "100%", ...fillStyle }}>
        <android.Android.VideoPlayer
          url={src}
          {...(capabilities.mute ? { muted } : {})}
          contentFit={fit === "cover" ? "cover" : "contain"}
          command={command?.kind}
          commandRevision={command?.revision}
          seekToMs={command?.position}
          style={{ width: "100%", height: "100%" }}
          onFirstFrame={() => setFirstFrame(true)}
          onVideoReady={(width, height) => {
            onVideoSize(width, height);
            setReady(true);
            report({ ready: true, loading: false });
          }}
          onVideoError={(error) =>
            report({ error, playing: false, loading: false })
          }
          onPlaybackStatus={(status, position, duration) =>
            report(nativeStatus(status, position, duration))
          }
          accessibilityLabel={label}
        />
      </div>
      {poster && !firstFrame && (
        <img
          src={poster}
          alt=""
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            objectFit: fit,
          }}
        />
      )}
    </div>
  );
}
