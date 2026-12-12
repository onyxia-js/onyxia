import { useReducedMotion } from 'one'
import { type GestureEvent, Gestures, useGesture } from 'one/gestures'
import * as values from 'one/values'
import { useValue } from 'one/values'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Intent } from './gesture-machine'
import { createInteraction, pinchPoints } from './interaction'
import type { Rect } from './math'

type Options = {
  open: boolean
  index: number
  count: number
  width: number
  height: number
  maxZoom: number
  wheelZoom?: boolean
  motionOnly?: boolean
  tapEnabled?: boolean
  canInteract?(): boolean
  canStartGesture?(): boolean
  onIndexChange(index: number): void
  onClose(): void
  onTap(event: {
    target: 'image' | 'backdrop'
    x: number
    y: number
    pointer: string
  }): void
}

/** Wires One's pan, pinch, and tap recognizers to the shared interaction rules. */
export function useInteraction(options: Options) {
  const reducedMotion = useReducedMotion()
  const latest = useRef({ ...options, reducedMotion })

  latest.current = { ...options, reducedMotion }

  const x = useValue(0)
  const y = useValue(0)
  const scale = useValue(1)
  const presence = useValue(1)
  const trackOffset = useValue(0)
  const host = useRef<HTMLElement | null>(null)
  const bounds = useRef({ width: 0, height: 0 })
  const [viewport, setViewport] = useState(bounds.current)
  const [snapshot, setSnapshot] = useState({
    transform: { x: 0, y: 0, scale: 1 },
    presence: 1,
    trackOffset: 0,
    dragging: false,
    zoomed: false,
    trackActive: false,
  })

  const discrete = useRef({
    dragging: false,
    zoomed: false,
    trackActive: false,
  })

  const controller = useRef<ReturnType<typeof createInteraction> | null>(null)

  if (!controller.current) {
    controller.current = createInteraction({
      size: () => bounds.current,
      imageSize: () => ({
        width: latest.current.width,
        height: latest.current.height,
      }),
      count: () => latest.current.count,
      index: () => latest.current.index,
      maxZoom: () => latest.current.maxZoom,
      interactive: () =>
        latest.current.open && (latest.current.canInteract?.() ?? true),
      update: (state, patch) => {
        if (patch.transform) {
          x.set(patch.transform.x)
          y.set(patch.transform.y)
          scale.set(patch.transform.scale)
        }

        if (patch.presence !== undefined) {
          presence.set(patch.presence)
        }

        if (patch.trackOffset !== undefined) {
          trackOffset.set(patch.trackOffset)
        }

        const zoomed = scale.get() > 1.01
        const trackActive = state.trackOffset !== 0
        const previous = discrete.current

        if (
          latest.current.motionOnly &&
          previous.dragging === state.dragging &&
          previous.zoomed === zoomed &&
          previous.trackActive === trackActive
        ) {
          return
        }

        discrete.current = { dragging: state.dragging, zoomed, trackActive }
        setSnapshot({
          ...state,
          transform: { x: x.get(), y: y.get(), scale: scale.get() },
          presence: presence.get(),
          trackOffset: trackOffset.get(),
          zoomed,
          trackActive,
        })
      },
      motion: {
        read: () => ({
          transform: { x: x.get(), y: y.get(), scale: scale.get() },
          presence: presence.get(),
        }),
        stop: () => {
          x.stopAnimation()
          y.stopAnimation()
          scale.stopAnimation()
          presence.stopAnimation()
          trackOffset.stopAnimation()
        },
        settle: async (target) => {
          if (latest.current.reducedMotion) {
            x.set(target.x)
            y.set(target.y)
            scale.set(target.scale)
            return true
          }

          const spring = { stiffness: 280, damping: 30, mass: 1 }
          const finished = await Promise.all([
            x.setSource(values.Values.spring(target.x, spring)),
            y.setSource(values.Values.spring(target.y, spring)),
            scale.setSource(values.Values.spring(target.scale, spring)),
          ])

          return finished.every(Boolean)
        },
        inertia: async (velocity, bounds) => {
          const run = (
            value: typeof x,
            speed: number,
            min: number,
            max: number,
          ) => {
            const current = value.get()

            if (latest.current.reducedMotion) {
              value.set(Math.max(min, Math.min(max, current)))
              return Promise.resolve(true)
            }

            if (current < min || current > max) {
              return value.setSource(
                values.Values.spring(Math.max(min, Math.min(max, current)), {
                  stiffness: 280,
                  damping: 30,
                  mass: 1,
                  velocity: speed,
                }),
              )
            }

            return value.setSource(
              values.Values.decay(speed, { clamp: [min, max] }),
            )
          }

          const finished = await Promise.all([
            run(x, velocity.x, bounds.minX, bounds.maxX),
            run(y, velocity.y, bounds.minY, bounds.maxY),
          ])

          return finished.every(Boolean)
        },
        track: async (target) => {
          if (latest.current.reducedMotion) {
            trackOffset.set(target)
            return true
          }

          return trackOffset.setSource(
            values.Values.timing(target, {
              duration: 240,
              easing: [0.2, 0, 0, 1],
            }),
          )
        },
        restorePresence: async () => {
          if (latest.current.reducedMotion) {
            presence.set(1)
            return true
          }

          return presence.setSource(
            values.Values.spring(1, { stiffness: 280, damping: 30, mass: 1 }),
          )
        },
      },
      navigate: (index) => latest.current.onIndexChange(index),
      close: () => latest.current.onClose(),
      tap: (event) => latest.current.onTap(event),
    })
  }

  const interaction = controller.current

  useEffect(() => {
    const sync = () => {
      const transform = { x: x.get(), y: y.get(), scale: scale.get() }
      const zoomed = transform.scale > 1.01

      if (latest.current.motionOnly) {
        if (discrete.current.zoomed !== zoomed) {
          discrete.current = { ...discrete.current, zoomed }
          setSnapshot((previous) => ({ ...previous, zoomed }))
        }
      } else {
        setSnapshot((previous) => ({
          ...previous,
          transform,
          presence: presence.get(),
          trackOffset: trackOffset.get(),
          zoomed,
        }))
      }
    }

    const unsubscribe = [x, y, scale, presence, trackOffset].map((value) =>
      value.subscribe(sync),
    )

    return () => {
      for (const release of unsubscribe) {
        release()
      }
    }
  }, [x, y, scale, presence, trackOffset])

  useEffect(() => {
    interaction.reset()
  }, [interaction, options.index, options.open])

  useEffect(() => () => interaction.dispose(), [interaction])

  const measure = useCallback(() => {
    const rect = host.current?.getBoundingClientRect()

    if (
      rect &&
      (rect.width !== bounds.current.width ||
        rect.height !== bounds.current.height)
    ) {
      bounds.current = { width: rect.width, height: rect.height }
      setViewport(bounds.current)
    }
  }, [])

  useEffect(() => {
    if (options.open) {
      measure()
    }
  }, [measure, options.open, options.index])

  const send = (intent: Intent) => {
    if (latest.current.open && (latest.current.canInteract?.() ?? true)) {
      interaction.send(intent)
    }
  }

  const point = (event: GestureEvent) => ({ x: event.x, y: event.y })
  const pinch = (event: GestureEvent) => pinchPoints(event.focal, event.scale)
  const gestureRef = useGesture(
    Gestures.simultaneous(
      Gestures.pan({
        maxPointers: 1,
        onStart: (event) => {
          if (latest.current.canStartGesture?.() === false) {
            return
          }

          measure()
          send({
            kind: 'panStart',
            at: point(event),
            pointer:
              event.source === 'touch'
                ? 'touch'
                : event.source === 'wheel'
                  ? 'wheel'
                  : 'mouse',
          })
        },
        onChange: (event) => send({ kind: 'panMove', at: point(event) }),
        onFinalize: (event, success) =>
          send({
            kind: 'panEnd',
            at: point(event),
            velocity: event.velocity,
            cancelled: !success,
          }),
      }),
      Gestures.pinch({
        enabled: options.maxZoom > 1,
        wheel: options.wheelZoom ?? false,
        onStart: (event) => {
          measure()

          const [a, b] = pinchPoints(event.focal, 1)

          send({ kind: 'pinchStart', a, b })
        },
        onChange: (event) => {
          const [a, b] = pinch(event)

          send({ kind: 'pinchMove', a, b })
        },
        onFinalize: (_event, success) =>
          send({ kind: 'pinchEnd', cancelled: !success }),
      }),
      Gestures.exclusive(
        Gestures.tap({
          taps: 2,
          enabled: options.maxZoom > 1,
          onEnd: (event, success) => {
            if (success && latest.current.canStartGesture?.() !== false) {
              measure()
              send({ kind: 'doubleTap', at: point(event) })
            }
          },
        }),
        Gestures.tap({
          enabled: options.tapEnabled !== false,
          onEnd: (event, success) => {
            if (success && latest.current.canStartGesture?.() !== false) {
              measure()
              send({
                kind: 'tap',
                at: point(event),
                pointer: event.source === 'touch' ? 'touch' : 'mouse',
              })
            }
          },
        }),
      ),
    ),
  )

  const ref = useCallback(
    (node: HTMLElement | null) => {
      host.current = node

      const release = gestureRef(node)

      if (node) {
        return () => {
          release?.()
          if (host.current === node) {
            host.current = null
          }
        }
      }
    },
    [gestureRef],
  )

  return {
    ...snapshot,
    motion: { x, y, scale, presence, trackOffset },
    viewport,
    ref,
    send,
    measure,
    getViewportRect: (): Rect | null => {
      const rect = host.current?.getBoundingClientRect()

      return rect
        ? { x: rect.left, y: rect.top, w: rect.width, h: rect.height }
        : null
    },
  }
}
