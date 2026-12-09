import { useMemo, useRef, useState } from "react";
import { Android } from "one/android";
import { IOSWebView } from "./ios-webview.ts";
import { loadComposition } from "./composition.ts";
import type { Playback } from "./page.ts";
import type { LottieController, LottieEngine, LottieFit } from "./types.ts";
import { useLottieSession } from "./use-lottie.ts";
import type { LottieProps } from "./index.tsx";

interface Page {
  html: string;
  script: string;
  message(value: string): void;
  fail(message: string): void;
}
interface MobileHost {
  open(page: Page): () => void;
  send(playback: Playback): void;
}

const mobileEngine: LottieEngine<MobileHost> = async ({
  host,
  source,
  signal,
  onError,
  onProgress,
  onEnded,
}) => {
  const composition = await loadComposition(source, signal);
  const { default: script } = await import("./page-script.js");
  signal.throwIfAborted();

  const json = JSON.stringify(composition).replaceAll("<", "\\u003c");
  const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}</style><body><script>globalThis.onyxiaComposition=${json};</script>`;
  const playback: Playback = {
    fit: "contain",
    speed: 1,
    loop: false,
    playing: false,
    progress: 0,
    seekRevision: 0,
  };
  let disposed = false;
  let close: (() => void) | undefined;
  function destroy() {
    if (disposed) return;
    disposed = true;
    close?.();
  }
  function configure(options: {
    fit: LottieFit;
    speed: number;
    loop: boolean;
  }) {
    Object.assign(playback, options);
    host.send(playback);
  }
  const player = {
    destroy,
    configure,
    play() {
      playback.playing = true;
      host.send(playback);
    },
    pause() {
      playback.playing = false;
      host.send(playback);
    },
    seek(progress: number) {
      playback.progress = progress;
      playback.seekRevision++;
      host.send(playback);
    },
  };

  return new Promise((resolve, reject) => {
    let ready = false;
    const timer = setTimeout(
      () => fail("Lottie WebView initialization timed out."),
      15000,
    );
    const cancel = () => {
      clearTimeout(timer);
      destroy();
      reject(signal.reason);
    };
    function fail(message: string) {
      if (disposed) return;
      const error = new Error(message);
      if (ready) onError(error);
      else {
        clearTimeout(timer);
        signal.removeEventListener("abort", cancel);
        destroy();
        reject(error);
      }
    }
    signal.addEventListener("abort", cancel, { once: true });
    close = host.open({
      html,
      script,
      fail,
      message(raw) {
        if (disposed) return;
        let message: { type?: string; value?: unknown };
        try {
          message = JSON.parse(raw);
        } catch {
          return;
        }
        if (!message || typeof message !== "object") return;
        const { type, value } = message;
        if (
          type === "ready" &&
          !ready &&
          typeof value === "number" &&
          Number.isFinite(value)
        ) {
          ready = true;
          clearTimeout(timer);
          signal.removeEventListener("abort", cancel);
          resolve({ player, duration: value });
        } else if (type === "error" && typeof value === "string") fail(value);
        else if (ready && type === "progress" && typeof value === "number")
          onProgress(value);
        else if (ready && type === "ended") {
          playback.playing = false;
          onEnded();
        }
      },
    });
  });
};

type AndroidHandle = React.ComponentRef<typeof Android.WebView>;

function MobileView({
  props,
  page,
  command,
  androidRef,
}: {
  props: LottieProps;
  page: Page | null;
  command: { revision: number; value: string };
  androidRef: React.RefObject<AndroidHandle | null>;
}) {
  const source = useMemo(() => (page ? { html: page.html } : null), [page]);
  if (!page || !source) return null;
  const style = {
    width: "100%",
    height: "100%",
    pointerEvents: "none",
  } as const;
  if (process.env.ONE_PLATFORM === "ios") {
    return (
      <IOSWebView
        html={`${page.html}<script>${page.script}</script>`}
        command={command}
        onMessage={page.message}
        onError={page.fail}
      />
    );
  }
  return (
    <Android.WebView
      ref={androidRef}
      source={source}
      injectedJavaScript={page.script}
      style={style}
      testID={typeof props.id === "string" ? props.id : undefined}
      onMessage={page.message}
      onError={page.fail}
      onProcessTerminate={() => page.fail("Lottie WebView terminated.")}
    />
  );
}

export function MobileLottie({
  props,
  renderHost,
}: {
  props: LottieProps;
  renderHost(
    controller: LottieController<HTMLDivElement>,
    surface: React.ReactNode,
  ): React.ReactNode;
}) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [page, setPage] = useState<{ document: Page; id: number } | null>(null);
  const nextId = useRef(0);
  const [command, setCommand] = useState({ revision: 0, value: "" });
  const androidRef = useRef<AndroidHandle>(null);
  const bridge = useMemo<MobileHost | null>(
    () =>
      host === null
        ? null
        : {
            open(page) {
              setCommand({ revision: 0, value: "" });
              const id = ++nextId.current;
              setPage({ document: page, id });
              return () =>
                setPage((current) => (current?.id === id ? null : current));
            },
            send(playback) {
              const value = JSON.stringify(playback);
              if (process.env.ONE_PLATFORM === "android")
                androidRef.current?.evaluateJavaScript(
                  `globalThis.onyxiaUpdate?.(${value})`,
                );
              else
                setCommand((previous) => ({
                  revision: previous.revision + 1,
                  value,
                }));
            },
          },
    [host],
  );
  const controller = useLottieSession(props, mobileEngine, bridge);
  return renderHost(
    { ...controller, attach: setHost },
    <MobileView
      props={props}
      key={page?.id}
      page={page?.document ?? null}
      command={command}
      androidRef={androidRef}
    />,
  );
}
