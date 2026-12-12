import { Gestures, useGesture, type GestureEvent } from 'one/gestures'
import { useValue, useInterpolate, Values } from 'one/values'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useMotion } from './motion.js'

/** Configure one-axis dismissal and optional intermediate stops. */
export type DragOptions = {
  /** Direction away from the resting position. */
  direction?: 'up' | 'down' | 'left' | 'right'
  /** Travel in pixels, defaulting to the element size. */
  distance?: number
  /** Fraction at which projected motion dismisses. */
  threshold?: number
  /** Optional intermediate resting fractions below the threshold. */
  snaps?: readonly number[]
  /** Called once after completing the departure. Remove or reset the panel here. */
  onDismiss: () => void
  /** Prevent dragging, for example while a nested scroller owns the gesture. */
  disabled?: boolean
  /** Decide whether the current gesture may take over from scrolling. */
  canStart?: (event: GestureEvent) => boolean
}

/** Bind gesture and motion to separate hosts for a dedicated drag handle. */
export function useDragDismiss({
  direction = 'down',
  distance,
  threshold = 0.5,
  snaps = [],
  onDismiss,
  disabled,
  canStart,
}: DragOptions) {
  const vertical = direction === 'down' || direction === 'up'
  const sign = direction === 'up' || direction === 'left' ? -1 : 1
  const ref = useRef<HTMLDivElement>(null)
  const [extent, resize] = useState(1)
  const length = Math.max(1, distance ?? extent)
  const offset = useValue(0)
  const progress = useInterpolate(
    offset,
    [0, sign * length].sort((a, b) => a - b),
    sign === 1 ? [0, 1] : [1, 0],
    { left: 'clamp', right: 'clamp' },
  )
  const [dragging, set] = useState(false)
  const session = useRef<number | null>(null)
  const generation = useRef(0)
  const { instant } = useMotion()
  const latest = useRef(onDismiss)
  useLayoutEffect(() => {
    latest.current = onDismiss
  })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || distance !== undefined) return
    function measure() {
      const rect = element?.getBoundingClientRect()
      if (rect) resize(vertical ? rect.height : rect.width)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [distance, vertical])
  useLayoutEffect(() => {
    session.current = null
    set(false)
    offset.set(0)
    return () => {
      generation.current++
      offset.stopAnimation()
    }
  }, [offset, direction, disabled])
  function move(event: GestureEvent) {
    if (session.current === null) return
    const raw =
      sign *
      (session.current + (vertical ? event.translation.y : event.translation.x))
    const bound = Math.max(0, Math.min(length, raw))
    const delta = raw - bound
    offset.set(sign * (bound + delta / (3 + Math.abs(delta) / length)))
  }
  const gesture = useGesture(
    disabled
      ? undefined
      : Gestures.pan({
          maxPointers: 1,
          ...(vertical
            ? {
                activeOffsetY: [-6, 6] as const,
                failOffsetX: [-14, 14] as const,
              }
            : {
                activeOffsetX: [-6, 6] as const,
                failOffsetY: [-14, 14] as const,
              }),
          onStart(event) {
            if (canStart && !canStart(event)) return
            generation.current++
            offset.stopAnimation()
            session.current = offset.get()
            set(true)
            move(event)
          },
          onChange: move,
          onFinalize(event, success) {
            if (session.current === null) return
            if (success) move(event)
            session.current = null
            set(false)
            const velocity = success
              ? vertical
                ? event.velocity.y
                : event.velocity.x
              : 0
            const projected = (sign * (offset.get() + velocity * 0.16)) / length
            const dismiss = success && projected >= threshold
            const fraction = dismiss
              ? 1
              : success
                ? snaps.reduce(
                    (best, s) =>
                      s > 0 &&
                      s < threshold &&
                      Math.abs(s - projected) < Math.abs(best - projected)
                        ? s
                        : best,
                    0,
                  )
                : 0
            const target = sign * length * fraction
            const token = ++generation.current
            if (instant) {
              offset.set(target)
              if (dismiss) latest.current()
              return
            }
            void offset
              .setSource(Values.spring(target, { ...motion.settle, velocity }))
              .then((done) => {
                if (done && dismiss && generation.current === token)
                  latest.current()
              })
          },
        }),
  )
  return {
    ref,
    gesture,
    progress,
    dragging,
    motion: vertical ? { translateY: offset } : { translateX: offset },
  }
}

/** Dismiss a panel by dragging, with a continuous One progress value for linked effects. */
export function DragDismiss({
  children,
  ...options
}: DragOptions & {
  /** Content or renderer receiving gesture state. */
  children:
    | ReactNode
    | ((state: ReturnType<typeof useDragDismiss>) => ReactNode)
}) {
  const state = useDragDismiss(options)
  return (
    <div ref={state.ref} motion={state.motion}>
      <div ref={state.gesture}>
        {typeof children === 'function' ? children(state) : children}
      </div>
    </div>
  )
}
