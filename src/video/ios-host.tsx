import * as ios from "one/ios";
import type { VideoSurfaceProps } from "./host-types.ts";
import { NativeHost } from "./native-host.tsx";

export const capabilities = {
  playback: true,
  mute: false,
  fill: false,
  nativeControls: true,
};

export function Host(props: VideoSurfaceProps) {
  // Keep the SwiftUI component name in the graph for One's native link-set scan.
  return (
    <NativeHost
      key="OneNativeVideoPlayer"
      {...props}
      Player={ios.iOS.VideoPlayer}
    />
  );
}
