import { NativeLottie } from "./native-player.tsx";
import {
  type ComponentPropsWithoutRef,
  type ReactNode,
  useImperativeHandle,
  type Ref,
} from "react";
import type { LottieController, LottieEngine, LottieOptions } from "./types.ts";
import { useLottie } from "./use-lottie.ts";
import { lottieWeb } from "./web.ts";

/** Playback inputs, host styling, and optional custom presentation. */
export interface LottieProps
  extends LottieOptions,
    Omit<
      ComponentPropsWithoutRef<"div">,
      "onError" | "onProgress" | "onEnded"
    > {
  /** Override the built-in rendering engine. */
  engine?: LottieEngine<HTMLDivElement>;
  /** Access playback state and commands imperatively. */
  ref?: Ref<LottieController<HTMLDivElement>>;
  /** Replace the default host and render controls or fallback content. Attach the controller to the host and render the supplied surface inside it. */
  render?(
    controller: LottieController<HTMLDivElement>,
    surface: ReactNode,
  ): ReactNode;
}

/** Render Lottie with a styleable host and no built-in controls. */
export function Lottie(props: LottieProps) {
  if (
    !props.engine &&
    typeof process !== "undefined" &&
    (process.env.ONE_PLATFORM === "ios" ||
      process.env.ONE_PLATFORM === "android" ||
      process.env.ONE_PLATFORM === "macos")
  ) {
    return (
      <NativeLottie
        props={props}
        renderHost={(controller, surface) => (
          <Presentation
            props={props}
            controller={controller}
            surface={surface}
          />
        )}
      />
    );
  }
  return <EngineLottie props={props} />;
}

function EngineLottie({ props }: { props: LottieProps }) {
  const controller = useLottie(props, props.engine ?? lottieWeb);
  return <Presentation props={props} controller={controller} />;
}

function Presentation({
  props,
  controller,
  surface,
}: {
  props: LottieProps;
  controller: LottieController<HTMLDivElement>;
  surface?: ReactNode;
}) {
  const {
    source,
    autoPlay,
    reloadKey,
    playing,
    progress,
    speed,
    loop,
    fit,
    onLoaded,
    onProgress,
    onEnded,
    onError,
    engine,
    ref,
    render,
    style,
    children,
    ...hostProps
  } = props;
  useImperativeHandle(ref, () => controller, [controller]);
  if (render) return render(controller, surface);
  const named = hostProps["aria-label"] || hostProps["aria-labelledby"];
  return (
    <div
      aria-hidden={named ? undefined : true}
      role={named ? "img" : undefined}
      {...hostProps}
      ref={controller.attach}
      style={{ width: "100%", aspectRatio: "1", ...style }}
    >
      {surface}
      {children}
    </div>
  );
}

/** Headless playback hook. */
export { useLottie } from "./use-lottie.ts";
/** Default browser engine. */
export { lottieWeb } from "./web.ts";
/** Lottie playback and engine contracts. */
export type {
  LottieController,
  LottieEngine,
  LottieFit,
  LottieOptions,
  LottiePlayer,
  LottieSource,
  LottieState,
} from "./types.ts";
