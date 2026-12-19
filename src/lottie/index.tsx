import type { JSX } from 'one/jsx'
import { type ReactNode, useImperativeHandle, type Ref } from 'react'

import type { LottieController, LottieEngine, LottieOptions } from 'onyxia/lottie/types.js'
import { useLottie } from 'onyxia/lottie/use-lottie.js'

/** Playback inputs, host styling, and optional custom presentation. */
export interface LottieProps
  extends
    LottieOptions,
    Omit<JSX.IntrinsicElements['div'], 'ref' | 'onError' | 'onProgress' | 'onEnded'> {
  /** Override the built-in rendering engine. */
  engine?: LottieEngine<HTMLDivElement>
  /** Access playback state and commands imperatively. */
  ref?: Ref<LottieController<HTMLDivElement>>
  /** Replace the default host and render controls or fallback content. Attach the controller to the host and render the supplied surface inside it. */
  render?(controller: LottieController<HTMLDivElement>, surface: ReactNode): ReactNode
}

/**
 * Render Lottie with a styleable host and no built-in controls.
 *
 * @featured
 */
export function Lottie(props: LottieProps) {
  const controller = useLottie(props, props.engine)
  const { surface } = controller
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
  } = props

  useImperativeHandle(ref, () => controller, [controller])
  if (render) {
    return <>{render(controller, surface)}</>
  }

  const named = hostProps['aria-label'] || hostProps['aria-labelledby']

  return (
    <div
      aria-hidden={named ? undefined : true}
      role={named ? 'img' : undefined}
      {...hostProps}
      ref={controller.attach}
      style={{ width: '100%', aspectRatio: '1', ...style }}
    >
      {surface}
      {children}
    </div>
  )
}

export { useLottie } from 'onyxia/lottie/use-lottie.js'
export { lottieWeb } from 'onyxia/lottie/web.js'
export type {
  LottieController,
  LottieEngine,
  LottieFit,
  LottieOptions,
  LottiePlayer,
  LottieSource,
  LottieState,
} from 'onyxia/lottie/types.js'
