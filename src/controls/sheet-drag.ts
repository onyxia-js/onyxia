import { One } from 'one'
import { Gestures, useGesture, type GestureEvent, type GestureScroll } from 'one/gestures'
import { Values, useValue, useDerive } from 'one/values'
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'
import { projectRelease, resistTravel } from 'onyxia/polish/drag-physics.js'
import type { usePresentation } from 'onyxia/controls/motion.js'

type Drag = {
  scroll: GestureScroll | null
  startY: number
  origin: number
  lastStop: number
  started: boolean
  height: number
}

export function useSheetDrag({
  enabled,
  haptics,
  surface,
  presence,
  points,
  current,
  onSnap,
  dismiss,
}: {
  enabled: boolean
  haptics?: boolean
  surface: RefObject<HTMLElement | null>
  presence: ReturnType<typeof usePresentation>
  points: number[]
  current?: number
  onSnap: (height: number) => void
  dismiss: () => void
}) {
  const session = useRef<Drag | null>(null)
  const { dragOffset, policy } = presence
  const extent = useValue(current ?? 1)
  // Grow the panel upwards without exposing a gap under its bottom edge.
  const expandedHeight = useDerive(
    () => extent.get() - Math.min(0, dragOffset.get()),
    [extent, dragOffset],
  )

  const downwardOffset = useDerive(() => Math.max(0, dragOffset.get()), [dragOffset])

  useLayoutEffect(() => {
    if (current != null) {
      extent.set(current)
    }
  }, [extent, current])

  const backdropOpacity = useDerive(
    () =>
      presence.openProgress.get() * Math.max(0, 1 - Math.max(0, dragOffset.get()) / extent.get()),
    [presence.openProgress, dragOffset, extent],
  )

  useLayoutEffect(() => {
    if (enabled) {
      dragOffset.set(0)
    }

    return () => {
      session.current?.scroll?.release()
      session.current = null
      dragOffset.stopAnimation()
    }
  }, [enabled, dragOffset])

  function stopFor(remaining: number, height: number) {
    if (remaining < (points[0] ?? height) / 2) {
      return 0
    }

    return points.length
      ? points.reduce((best, n) =>
          Math.abs(n - remaining) < Math.abs(best - remaining) ? n : best,
        )
      : -1
  }

  function move(event: GestureEvent) {
    const drag = session.current

    if (!drag) {
      return
    }

    const y = event.windowY - drag.startY

    if (!drag.started) {
      // Let One scroll the touched descendant. Only count movement after it reaches the edge.
      if ((drag.scroll?.offset.y ?? 0) > 0.5 || (surface.current?.scrollTop ?? 0) > 0.5) {
        drag.origin = y
        return
      }

      const dy = y - drag.origin

      if (dy < 0 && (points.at(-1) ?? 0) <= drag.height) {
        drag.origin = y
        return
      }

      if (Math.abs(dy) < 3) {
        return
      }

      drag.scroll?.hold({ y: 0 })
      dragOffset.stopAnimation()
      drag.origin -= dragOffset.get()
      drag.started = true
      extent.set(drag.height)
    }

    const min = Math.min(0, drag.height - (points.at(-1) ?? drag.height))

    const offset = resistTravel(y - drag.origin, min, drag.height, drag.height)

    dragOffset.set(offset)
    if (haptics) {
      const next = stopFor(drag.height - offset, drag.height)

      if (next !== drag.lastStop) {
        drag.lastStop = next
        One.Haptics.selection()
      }
    }
  }

  const gesture = useGesture(
    enabled
      ? Gestures.pan({
          simultaneousWith: [Gestures.scroll],
          maxPointers: 1,
          activeOffsetY: [-6, 6],
          failOffsetX: [-10, 10],
          onPointers(batch, control) {
            if (batch.phase === 'down' && batch.pointers.length === 1) {
              let scroll: GestureScroll | null = null

              try {
                scroll = control.scroll('y')
              } catch (error) {
                // Some One test hosts expose the gesture API without scroll handles.
                if (!(error instanceof Error && error.message.includes('gestureScrollFind'))) {
                  throw error
                }
              }

              session.current = {
                startY: batch.pointers[0].windowY,
                scroll,
                origin: 0,
                lastStop: current ?? -1,
                started: false,
                height: Math.max(
                  1,
                  surface.current?.getBoundingClientRect().height ?? current ?? 1,
                ),
              }
            }
          },
          onStart: move,
          onChange: move,
          onFinalize(event, success) {
            const drag = session.current

            session.current = null
            if (!drag?.started) {
              return
            }

            drag.scroll?.release()

            const velocity = success ? event.velocity.y : 0
            const offset = dragOffset.get()
            const projected = projectRelease(offset, velocity)
            const next = stopFor(drag.height - projected, drag.height)

            if (success && offset > 0 && next === 0) {
              dismiss()
            }

            if (success && next > 0 && next !== current) {
              dragOffset.set(offset + next - drag.height)
              onSnap(next)
            }

            if (!policy.amount) {
              dragOffset.set(0)
            } else {
              void dragOffset.setSource(Values.spring(0, { ...policy.spring, velocity }))
            }
          },
        })
      : undefined,
  )

  const ref = useCallback(
    (node: HTMLElement | null) => {
      surface.current = node

      const release = gesture(node)

      return () => {
        release?.()
        surface.current = null
      }
    },
    [surface, gesture],
  )

  const travel =
    current == null
      ? { translateY: dragOffset }
      : { translateY: downwardOffset, height: expandedHeight }

  const slide = presence.slide
  const combined = useDerive(
    () => travel.translateY.get() + (slide?.get() ?? 0),
    [travel.translateY, slide],
  )

  const motion = { ...travel, ...presence.surface, ...(slide ? { translateY: combined } : {}) }

  return { ref, backdropOpacity, motion }
}
