import { One } from "one";
import { Slider } from "one/ui";
import {
  type ComponentType,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { getHost } from "./host.ts";
import type { VideoCommand, VideoSurfaceProps } from "./host-types.ts";
import { initial, seekPosition, type VideoState } from "./session.ts";

type CSSProperties = One.CSSProperties;

/** Observed host playback state. */
export type { VideoState } from "./session.ts";

/** Props for a replacement surface component. */
export type { VideoSurfaceProps } from "./host-types.ts";

/** A playback command delivered to a replacement surface. */
export type { VideoCommand } from "./host-types.ts";

/** Host implementation for use with the shared controller. */
export interface VideoAdapter {
  /** Features implemented by the replacement surface. */
  capabilities: VideoCapabilities;
  /** Surface component, mounted once for each source. */
  Host: ComponentType<VideoSurfaceProps>;
}

/** Fit the whole frame, crop to cover, or stretch to fill where supported. */
export type VideoFit = "contain" | "cover" | "fill";

/** Playback configuration and lifecycle callbacks for a source. */
export interface VideoOptions {
  /** Media URL. An empty string clears the player. */
  src: string;
  /** Poster image URL. */
  poster?: string;
  /** Content fit, defaulting to contain. */
  fit?: VideoFit;
  /** Desired playing state. When supplied, play and pause request a prop change. */
  playing?: boolean;
  /** Start playback for each new source when playing is uncontrolled. */
  autoPlay?: boolean;
  /** Desired mute state where supported. */
  muted?: boolean;
  /** Restart on end unless controlled playing is false. */
  loop?: boolean;
  /** Accessible name for the playback surface. */
  label?: string;
  /** Optional app-owned replacement for the built-in host adapter. */
  adapter?: VideoAdapter;
  /** Styles for the playback surface. */
  surfaceStyle?: CSSProperties;
  /** Called once per source when the host reports metadata readiness. */
  onReady?: (state: VideoState) => void;
  /** Called each time playback reaches the end, including when looping. */
  onEnded?: (state: VideoState) => void;
  /** Called when the host reports a new failure. */
  onError?: (state: VideoState) => void;
  /** Receives play and pause requests from shared controls or the handle. */
  onPlayingChange?: (playing: boolean) => void;
  /** Receives mute requests from shared controls or the handle. */
  onMutedChange?: (muted: boolean) => void;
}

/** Imperative actions for the current source. */
export interface VideoHandle {
  /** Start or resume playback, or request a controlled update. */
  play(): void;
  /** Pause playback, or request a controlled update. */
  pause(): void;
  /** Seek in milliseconds. Nonfinite positions are ignored. */
  seekTo(position: number): void;
  /** Set mute where supported, or request a controlled update. */
  setMuted(muted: boolean): void;
}

/** Host features that callers can use to adapt their controls. */
export interface VideoCapabilities {
  /** Whether an embedded playback surface is available. */
  playback: boolean;
  /** Whether mute is supported. */
  mute: boolean;
  /** Whether stretch-to-fill is supported. */
  fill: boolean;
  /** Whether the host adds its own transport controls. */
  nativeControls: boolean;
}

/** Playback state, behavior, and the optional built-in surface. */
export interface VideoController extends VideoHandle {
  /** Observed playback state for the current source. */
  state: VideoState;
  /** Effective mute setting. */
  muted: boolean;
  /** Features implemented by the current host. */
  capabilities: VideoCapabilities;
  /** Render this node once to attach the host player. Commands can be issued before attachment. */
  surface: ReactNode;
}

function createSession(initialOptions: VideoOptions) {
  let state = initialOptions.src ? initial : { ...initial, loading: false };
  let options: VideoOptions | undefined = initialOptions;
  let send: ((kind: VideoCommand, position?: number) => void) | null = null;
  let playbackRequested = false;
  const pending = new Map<
    "seek" | "playback",
    [kind: VideoCommand, position?: number]
  >();
  const listeners = new Set<() => void>();

  function dispatch(kind: VideoCommand, position?: number) {
    if (send) {
      send(kind, position);
    } else {
      const key = kind === "seek" ? "seek" : "playback";
      // Preserve the order of surviving commands after coalescing.
      pending.delete(key);
      pending.set(key, [kind, position]);
    }
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => state,
    start() {
      if (
        options?.autoPlay &&
        options.playing === undefined &&
        !playbackRequested
      )
        dispatch("play");
    },
    configure(next: VideoOptions) {
      options = next;
    },
    disconnect() {
      options = undefined;
    },
    connect(next: typeof send) {
      send = next;
      if (!next || pending.size === 0) return;
      const commands = [...pending.values()];
      pending.clear();
      for (const [kind, position] of commands) dispatch(kind, position);
    },
    command(kind: VideoCommand, position?: number) {
      if (kind !== "seek") playbackRequested = true;
      dispatch(kind, position);
    },
    report(update: Partial<VideoState>) {
      if (!options) return;
      const previous = state;
      const next = { ...previous, ...update };
      if (
        Object.keys(update).every((key) =>
          Object.is(
            next[key as keyof VideoState],
            previous[key as keyof VideoState],
          ),
        )
      )
        return;
      state = next;
      for (const listener of listeners) listener();
      if (next.ready && !previous.ready) options.onReady?.(next);
      if (next.error && next.error !== previous.error) options.onError?.(next);
      if (next.ended && !previous.ended) {
        options.onEnded?.(next);
        if (options.loop && options.playing !== false) send?.("play");
      }
    },
  };
}

/** Create a source-scoped playback controller and render its surface in your layout. */
export function useVideo(options: VideoOptions): VideoController {
  const { capabilities, Host } = options.adapter ?? getHost();
  const { src, playing } = options;
  // A new source must never receive a late event from the previous host.
  // biome-ignore lint/correctness/useExhaustiveDependencies: A replacement host needs its own session.
  const session = useMemo(() => createSession(options), [src, Host]);
  const state = useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.snapshot,
  );
  const [localMuted, setLocalMuted] = useState(false);
  const muted = capabilities.mute && (options.muted ?? localMuted);

  useLayoutEffect(() => {
    session.configure(options);
  }, [session, options]);
  useLayoutEffect(() => () => session.disconnect(), [session]);

  useEffect(() => session.start(), [session]);

  useEffect(() => {
    if (playing !== undefined) session.command(playing ? "play" : "pause");
  }, [session, playing]);

  const requestPlaying = (next: boolean) => {
    if (!src || !capabilities.playback) return;
    if (playing === undefined) session.command(next ? "play" : "pause");
    options.onPlayingChange?.(next);
  };

  return {
    state,
    muted,
    capabilities,
    play: () => requestPlaying(true),
    pause: () => requestPlaying(false),
    seekTo(position) {
      if (src && capabilities.playback && Number.isFinite(position))
        session.command(
          "seek",
          seekPosition(position, session.snapshot().duration),
        );
    },
    setMuted(next) {
      if (!capabilities.mute || next === muted) return;
      if (options.muted === undefined) setLocalMuted(next);
      options.onMutedChange?.(next);
    },
    surface: src ? (
      <Host
        key={src}
        src={src}
        poster={options.poster}
        fit={options.fit ?? "contain"}
        muted={muted}
        label={options.label ?? "Video"}
        style={options.surfaceStyle}
        connect={session.connect}
        report={session.report}
      />
    ) : options.poster ? (
      <img
        src={options.poster}
        alt={options.label ?? "Video"}
        style={options.surfaceStyle}
      />
    ) : null,
  };
}

/** Props for the optional default transport. */
export interface VideoControlsProps {
  /** Controller for the displayed source. */
  player: VideoController;
  /** Class for the controls container. */
  className?: string;
  /** Inline styles for the controls container. */
  style?: CSSProperties;
}

function timeLabel(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function VideoSeekSlider({ player }: { player: VideoController }) {
  const { duration, position, ready } = player.state;
  const system = One.platform === "ios" || One.platform === "android";
  const step = duration > 0 ? Math.min(0.1, duration / 1000) : 0.1;
  return (
    <Slider.Root
      aria-label="Seek in seconds"
      min={0}
      max={duration > 0 ? duration / 1000 : 1}
      step={step}
      largeStep={5}
      value={Math.min(position, duration) / 1000}
      disabled={!ready || duration <= 0}
      onValueChange={(seconds) => player.seekTo(seconds * 1000)}
      style={{ width: 148 }}
    >
      <Slider.Control
        style={{
          display: "flex",
          alignItems: "center",
          height: 32,
          marginInline: system ? 0 : 10,
        }}
      >
        {system ? (
          <Slider.Track>
            <Slider.Indicator />
            <Slider.Thumb />
          </Slider.Track>
        ) : (
          <Slider.Track
            style={{
              width: "100%",
              height: 4,
              borderRadius: 2,
              backgroundColor: "#8b95a1",
            }}
          >
            <Slider.Indicator
              style={{
                height: "100%",
                borderRadius: 2,
                backgroundColor: "light-dark(#225bd2, #95b5ff)",
              }}
            />
            <Slider.Thumb
              aria-label="Seek in seconds"
              aria-valuetext={`${position / 1000} seconds`}
              style={{
                top: -7,
                width: 18,
                height: 18,
                borderRadius: 9,
                backgroundColor: "light-dark(#225bd2, #95b5ff)",
              }}
            />
          </Slider.Track>
        )}
      </Slider.Control>
    </Slider.Root>
  );
}

/** Accessible play, pause, seek, time, and mute controls for a controller. */
export function VideoControls({
  player,
  className,
  style,
}: VideoControlsProps) {
  const { state } = player;
  const canSeek = state.ready && state.duration > 0;
  const canPlay =
    player.capabilities.playback && (state.loading || state.ready);
  return (
    <fieldset
      aria-label="Video controls"
      className={className}
      style={{
        display: "flex",
        border: 0,
        margin: 0,
        padding: 0,
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
        ...style,
      }}
    >
      <button
        type="button"
        disabled={!canPlay}
        onClick={state.playing ? player.pause : player.play}
      >
        {state.playing ? "Pause" : "Play"}
      </button>
      <button
        type="button"
        disabled={!canSeek || state.position <= 0}
        onClick={() => player.seekTo(state.position - 5000)}
      >
        Back 5 seconds
      </button>
      <VideoSeekSlider player={player} />
      <button
        type="button"
        disabled={!canSeek || state.position >= state.duration}
        onClick={() => player.seekTo(state.position + 5000)}
      >
        Forward 5 seconds
      </button>
      <span>
        {timeLabel(state.position)} /{" "}
        {state.duration ? timeLabel(state.duration) : "–"}
      </span>
      {player.capabilities.mute && (
        <button
          type="button"
          aria-pressed={player.muted}
          onClick={() => player.setMuted(!player.muted)}
        >
          Mute
        </button>
      )}
      {state.error && <span role="status">{state.error}</span>}
    </fieldset>
  );
}

/** Convenience player props with optional replacement transport. */
export interface VideoProps extends VideoOptions {
  /** Custom transport, or false to omit the shared controls. */
  controls?: false | ((player: VideoController) => ReactNode);
  /** Container class. */
  className?: string;
  /** Container style. */
  style?: CSSProperties;
  /** Imperative handle for the current source. */
  videoRef?: Ref<VideoHandle>;
}

/** Render the host surface and default or app-owned controls. */
export function Video({
  controls,
  className,
  style,
  videoRef,
  ...options
}: VideoProps) {
  const player = useVideo(options);
  useImperativeHandle(videoRef, () => player, [player]);
  return (
    <div className={className} style={style}>
      {player.surface}
      {typeof controls === "function"
        ? controls(player)
        : controls !== false && <VideoControls player={player} />}
    </div>
  );
}
