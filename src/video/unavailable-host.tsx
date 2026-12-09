import { useEffect } from "react";
import type { VideoSurfaceProps } from "./host-types.ts";

export const capabilities = {
  playback: false,
  mute: false,
  fill: false,
  nativeControls: false,
};

export function Host({ poster, label, style, report }: VideoSurfaceProps) {
  useEffect(() => {
    report({
      loading: false,
      error: "Embedded video is unavailable on this host",
    });
  }, [report]);
  return poster ? <img src={poster} alt={label} style={style} /> : null;
}
