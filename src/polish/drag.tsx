import { Gestures, useGesture, type GestureEvent } from 'one/gestures'
import { useValue, useInterpolate, Values } from 'one/values'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useMotion } from './motion.js'

/** Configure one-axis dismissal and optional intermediate stops. */
export type DragOptions = {
  /** Resistance outside travel bounds. Defaults to three. */
  resistance?: number
  /** Seconds of release velocity used to project the destination. */
  projection?: number
  /** Controlled resting fraction. */
  snap?: number
  /** Request a new resting fraction. */
  onSnap?: (fraction: number) => void
  /** Defer to a nested scroller until it reaches the dismissal edge. */
  scrollRef?: import('react').RefObject<HTMLElement | null>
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
  resistance = 3,
  projection = 0.16,
  snap,
  onSnap,
  scrollRef,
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
  const { amount, spring } = useMotion()
  const gestureProgress = useValue(0)
  const rest = useRef(0)
  const controlled = snap
  const latest = useRef(onDismiss)

  useLayoutEffect(() => {
    latest.current = onDismiss
  })

  useLayoutEffect(() => {
    const element = ref.current

    if (!element || distance !== undefined) {
      return
    }

    function measure() {
      const rect = element?.getBoundingClientRect()

      if (rect) {
        resize(vertical ? rect.height : rect.width)
      }
    }

    measure()

    const observer = new ResizeObserver(measure)

    observer.observe(element)
    return () => observer.disconnect()
  }, [distance, vertical])

  useLayoutEffect(() => {
    session.current = null
    set(false)
    gestureProgress.set(0)
    return () => {
      generation.current++
      offset.stopAnimation()
    }
  }, [offset, direction, disabled, gestureProgress])

  function settle(fraction: number, velocity = 0) {
    const token = ++generation.current

    session.current = null
    set(false)
    gestureProgress.set(0)

    const target = sign * length * fraction
    function complete() {
      if (generation.current === token && fraction === 1) {
        latest.current()
      }
    }

    if (!amount) {
      offset.set(target)
      complete()
    } else {
      void offset.setSource(Values.spring(target, { ...spring, velocity })).then((done) => {
        if (done) {
          complete()
        }
      })
    }
  }

  useLayoutEffect(() => {
    rest.current = Math.max(0, Math.min(0.999, controlled ?? rest.current))
    if (session.current === null) {
      settle(rest.current)
    }
  }, [controlled, length, direction, disabled])

  function reset() {
    if (snap === undefined) {
      rest.current = 0
    }

    onSnap?.(0)
    settle(snap ?? 0)
  }

  function move(event: GestureEvent) {
    if (session.current === null) {
      return
    }

    const raw = sign * (session.current + (vertical ? event.translation.y : event.translation.x))
    const bound = Math.max(0, Math.min(length, raw))
    const delta = raw - bound

    gestureProgress.set((raw - rest.current * length) / length)
    offset.set(sign * (bound + delta / (Math.max(1, resistance) + Math.abs(delta) / length)))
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
            const scroll = scrollRef?.current

            if (scroll) {
              const position = vertical ? scroll.scrollTop : scroll.scrollLeft
              const limit = vertical
                ? scroll.scrollHeight - scroll.clientHeight
                : scroll.scrollWidth - scroll.clientWidth

              if (sign === 1 ? position > 0 : position < limit - 1) {
                return
              }
            }

            if (canStart && !canStart(event)) {
              return
            }

            generation.current++
            offset.stopAnimation()
            session.current = offset.get()
            set(true)
            move(event)
          },
          onChange: move,
          onFinalize(event, success) {
            if (session.current === null) {
              return
            }

            if (success) {
              move(event)
            }

            session.current = null
            set(false)

            const velocity = success ? (vertical ? event.velocity.y : event.velocity.x) : 0
            const projected = (sign * (offset.get() + velocity * projection)) / length
            const dismiss = success && projected >= threshold
            const fraction = dismiss
              ? 1
              : success
                ? snaps.reduce(
                    (best, s) =>
                      s > 0 && s < threshold && Math.abs(s - projected) < Math.abs(best - projected)
                        ? s
                        : best,
                    0,
                  )
                : 0

            if (dismiss) {
              settle(1, velocity)
              return
            }

            const next = success ? fraction : rest.current

            if (success) {
              onSnap?.(next)
            }

            if (snap === undefined && next !== rest.current) {
              rest.current = next
            }

            settle(snap ?? next, velocity)
          },
        }),
  )

  return {
    ref,
    gesture,
    progress,
    gestureProgress,
    reset,
    dismiss: () => settle(1),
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
  children: ReactNode | ((state: ReturnType<typeof useDragDismiss>) => ReactNode)
}) {
  const state = useDragDismiss(options)

  return (
    <div ref={state.ref} motion={state.motion}>
      <div ref={state.gesture}>{typeof children === 'function' ? children(state) : children}</div>
    </div>
  )
}
