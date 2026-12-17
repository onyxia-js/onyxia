import { type Value, useDerive } from 'one/values'
import { fit } from './math'
import { useInteraction } from './use-interaction'

/** Position and scale of an image relative to its fitted frame. */
export interface LightboxTransform {
  /** Horizontal translation in viewport pixels. */
  x: number
  /** Vertical translation in viewport pixels. */
  y: number
  /** Scale around the fitted frame's top-left corner. */
  scale: number
}

/** The image's contained frame in viewport pixels. */
export interface LightboxFrame {
  /** Left edge relative to the viewport. */
  x: number
  /** Top edge relative to the viewport. */
  y: number
  /** Fitted width. */
  width: number
  /** Fitted height. */
  height: number
}

/** Options for an app-owned lightbox viewport. */
export interface LightboxInteractionOptions {
  /** Whether gestures should be accepted. */
  open: boolean
  /** Current media index. */
  index: number
  /** Number of media items. */
  count: number
  /** Original image width in pixels. */
  imageWidth: number
  /** Original image height in pixels. */
  imageHeight: number
  /** Maximum image scale; defaults to 4. */
  maxZoom?: number
  /** Enable trackpad pinch and modifier-wheel zoom on web. */
  wheelZoom?: boolean
  /** Enable single taps. Set false for media with its own playback controls. */
  tapEnabled?: boolean
  /** Check whether interaction is allowed, including during transitions. */
  canInteract?(): boolean
  /** Check whether a gesture can start on the current pointer target. */
  canStartGesture?(): boolean
  /** Re-render for numeric motion snapshots; defaults to true. Set false when using motion values. */
  trackMotionInReact?: boolean
  /** Receives requested page changes. */
  onIndexChange(index: number): void
  /** Receives a drag-to-dismiss request. */
  onClose(): void
  /** Receives taps; the caller decides their effect. */
  onTap?(event: LightboxInteractionTap): void
}

/** A tap reported by an app-owned viewport. */
export interface LightboxInteractionTap {
  /** Whether the tap hit the fitted image or surrounding space. */
  target: 'image' | 'backdrop'
  /** Horizontal position relative to the fitted image, in image widths. */
  x: number
  /** Vertical position relative to the fitted image, in image heights. */
  y: number
  /** Input source reported by One. */
  pointer: string
}

/** Motion values for rendering without a React update on every gesture sample. */
export interface LightboxMotion {
  /** Image translation on the horizontal axis. */
  x: Value<number>
  /** Image translation on the vertical axis. */
  y: Value<number>
  /** Image scale. */
  scale: Value<number>
  /** Backdrop opacity during a dismiss drag. */
  presence: Value<number>
  /** Horizontal page-track displacement. */
  trackOffset: Value<number>
  /** Combined image and track horizontal translation. */
  imageX: Value<number>
}

/** Live state and actions for an app-owned lightbox viewport. */
export interface LightboxInteraction {
  /** Attach to the element receiving gestures. */
  ref(node: HTMLElement | null): undefined | (() => void)
  /** Current viewport size in pixels. */
  viewport: { width: number; height: number }
  /** Contained image frame, or null before dimensions and layout are known. */
  frame: LightboxFrame | null
  /** Motion values for direct binding to One's motion prop. */
  motion: LightboxMotion
  /** React snapshot of image translation and scale; continuously updated unless trackMotionInReact is false. */
  transform: LightboxTransform
  /** React snapshot of backdrop visibility, from zero to one. */
  presence: number
  /** React snapshot of horizontal track displacement in pixels. */
  trackOffset: number
  /** Whether adjacent slides should be mounted for a page gesture. */
  trackActive: boolean
  /** Read viewport bounds in window coordinates for thumbnail transitions. */
  getViewportRect(): import('./math').Rect | null
  /** Dispatch a gesture intent from a custom input device. */
  send(intent: import('./gesture-machine').Intent): void
  /** Whether the image is enlarged beyond its fitted size. */
  zoomed: boolean
  /** Whether a dismiss drag is active. */
  dragging: boolean
  /** Remeasure the viewport after a host layout change. */
  measure(): void
  /** Increase image magnification. */
  zoomIn(): void
  /** Decrease image magnification. */
  zoomOut(): void
  /** Restore the fitted image. */
  resetZoom(): void
}

/** Use the lightbox gesture rules with app-owned rendering and controls. */
export function useLightboxInteraction(options: LightboxInteractionOptions): LightboxInteraction {
  const state = useInteraction({
    open: options.open,
    index: options.index,
    count: options.count,
    width: options.imageWidth,
    height: options.imageHeight,
    maxZoom: Number.isFinite(options.maxZoom) ? Math.max(1, options.maxZoom ?? 4) : 4,
    wheelZoom: options.wheelZoom,
    tapEnabled: options.tapEnabled,
    canInteract: options.canInteract,
    canStartGesture: options.canStartGesture,
    motionOnly: options.trackMotionInReact === false,
    onIndexChange: options.onIndexChange,
    onClose: options.onClose,
    onTap: (event) => options.onTap?.(event),
  })

  const imageX = useDerive(
    () => state.motion.x.get() + state.motion.trackOffset.get(),
    [state.motion.x, state.motion.trackOffset],
  )

  const frame =
    Number.isFinite(options.imageWidth) &&
    Number.isFinite(options.imageHeight) &&
    options.imageWidth > 0 &&
    options.imageHeight > 0 &&
    state.viewport.width > 0 &&
    state.viewport.height > 0
      ? fit(options.imageWidth / options.imageHeight, {
          x: 0,
          y: 0,
          w: state.viewport.width,
          h: state.viewport.height,
        })
      : null

  return {
    ref: state.ref,
    viewport: state.viewport,
    frame: frame && { x: frame.x, y: frame.y, width: frame.w, height: frame.h },
    motion: { ...state.motion, imageX },
    transform: state.transform,
    presence: state.presence,
    trackOffset: state.trackOffset,
    trackActive: state.trackActive,
    getViewportRect: state.getViewportRect,
    send: state.send,
    zoomed: state.zoomed,
    dragging: state.dragging,
    measure: state.measure,
    zoomIn: () => state.send({ kind: 'zoomBy', factor: 1.5 }),
    zoomOut: () => state.send({ kind: 'zoomBy', factor: 1 / 1.5 }),
    resetZoom: () => state.send({ kind: 'resetZoom' }),
  }
}
