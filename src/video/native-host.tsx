import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { iOS } from "one/ios";
import type { ComponentProps, ComponentType } from "react";
import type { VideoCommand, VideoSurfaceProps } from "./host-types.ts";
import { nativeStatus } from "./session.ts";

export function NativeHost({
  Player,
  src,
  poster,
  fit,
  label,
  style,
  report,
  connect,
}: VideoSurfaceProps & {
  Player: ComponentType<ComponentProps<typeof iOS.VideoPlayer>>;
}) {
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

  return (
    <div
      style={{ position: "relative", width: "100%", height: "100%", ...style }}
    >
      <Player
        url={src}
        contentFit={fit === "cover" ? "cover" : "contain"}
        command={command?.kind}
        commandRevision={command?.revision}
        seekToMs={command?.position}
        style={{ width: "100%", height: "100%" }}
        onFirstFrame={() => setFirstFrame(true)}
        onVideoReady={() => {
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
            objectFit: fit === "cover" ? "cover" : "contain",
          }}
        />
      )}
    </div>
  );
}
