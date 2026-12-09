import * as android from "one/android";
import type { VideoSurfaceProps } from "./host-types.ts";
import { NativeHost } from "./native-host.tsx";

export const capabilities = {
  playback: true,
  mute: false,
  fill: false,
  nativeControls: false,
};

export function Host(props: VideoSurfaceProps) {
  return <NativeHost {...props} Player={android.Android.VideoPlayer} />;
}
