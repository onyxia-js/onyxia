import { type GestureEvent, Gestures, useGesture } from 'one/gestures'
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
  canInteract?(): boolean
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
  const latest = useRef(options)

  latest.current = options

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
      update: (state) => {
        x.set(state.transform.x)
        y.set(state.transform.y)
        scale.set(state.transform.scale)
        presence.set(state.presence)
        trackOffset.set(state.trackOffset)
        const zoomed = state.transform.scale > 1.01
        const trackActive = state.trackOffset !== 0
        const previous = discrete.current
        if (
          latest.current.motionOnly &&
          previous.dragging === state.dragging &&
          previous.zoomed === zoomed &&
          previous.trackActive === trackActive
        )
          return
        discrete.current = { dragging: state.dragging, zoomed, trackActive }
        setSnapshot({ ...state, zoomed, trackActive })
      },
      navigate: (index) => latest.current.onIndexChange(index),
      close: () => latest.current.onClose(),
      tap: (event) => latest.current.onTap(event),
    })
  }

  const interaction = controller.current

  useEffect(() => {
    interaction.reset()
  }, [interaction, options.index, options.open])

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
            if (success) {
              measure()
              send({ kind: 'doubleTap', at: point(event) })
            }
          },
        }),
        Gestures.tap({
          onEnd: (event, success) => {
            if (success) {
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
