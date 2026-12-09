/** A playback snapshot. Times are in milliseconds. */
export interface VideoState {
  /** Metadata has become available for the current source. */
  ready: boolean;
  /** The host has signaled first-frame readiness for this load. */
  frameReady: boolean;
  /** The host has reported actual playback at least once for this load. */
  started: boolean;
  /** The host is playing or waiting for data with playback enabled. */
  playing: boolean;
  /** The host is waiting for data or preparing the source. */
  loading: boolean;
  /** Whether the current host reports a seek is still pending. */
  seeking: boolean;
  /** Playback reached the end of the source. */
  ended: boolean;
  /** Current position in milliseconds. */
  position: number;
  /** Duration in milliseconds, or zero when unknown or indefinite. */
  duration: number;
  /** Load or playback failure, if present. */
  error: string | null;
}

export const initial: VideoState = {
  ready: false,
  frameReady: false,
  started: false,
  playing: false,
  loading: true,
  seeking: false,
  ended: false,
  position: 0,
  duration: 0,
  error: null,
};

export function milliseconds(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

export function seekPosition(position: number, duration: number) {
  return duration > 0
    ? Math.min(milliseconds(position), duration)
    : milliseconds(position);
}

export function nativeStatus(
  status: string,
  position: number,
  duration: number,
  playWhenReady?: boolean,
): Partial<VideoState> {
  const timing = {
    position: milliseconds(position),
    duration: milliseconds(duration),
  };
  switch (status) {
    case "playing":
    case "paused":
    case "loading":
    case "ended":
      return {
        ...timing,
        ...(status === "playing" ? { started: true } : {}),
        playing:
          status === "playing" ||
          (status === "loading" && playWhenReady === true),
        loading: status === "loading",
        ended: status === "ended" && playWhenReady !== false,
      };
    case "failed":
      return { ...timing, playing: false, loading: false };
    default:
      return timing;
  }
}
