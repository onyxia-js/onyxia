import {
  createGestureMachine,
  type Intent,
  type Transform,
  type XY,
} from './gesture-machine'

import { clamp, fit, type Rect } from './math'

type InteractionState = {
  transform: Transform
  presence: number
  trackOffset: number
  dragging: boolean
}

type InteractionOptions = {
  size(): { width: number; height: number }
  imageSize(): { width: number; height: number } | null
  count(): number
  index(): number
  maxZoom(): number
  interactive(): boolean
  update(state: InteractionState): void
  navigate(index: number): void
  close(): void
  tap(event: {
    target: 'image' | 'backdrop'
    x: number
    y: number
    pointer: string
  }): void
}

const identity = (): Transform => ({ x: 0, y: 0, scale: 1 })

/** Connects the shared gesture rules to a host's live state and effects. */
export function createInteraction(options: InteractionOptions) {
  let state: InteractionState = {
    transform: identity(),
    presence: 1,
    trackOffset: 0,
    dragging: false,
  }

  const view = () => {
    const { width, height } = options.size()

    return { w: width, h: height }
  }

  const fitted = (): Rect | null => {
    const image = options.imageSize()
    const { w, h } = view()

    if (!image || image.width <= 0 || image.height <= 0 || w <= 0 || h <= 0) {
      return null
    }

    return fit(image.width / image.height, { x: 0, y: 0, w, h })
  }

  const machine = createGestureMachine({
    fit: fitted,
    view,
    transform: () => state.transform,
    maxZoom: () => Math.max(1, options.maxZoom()),
    itemCount: options.count,
    interactive: options.interactive,
  })

  function publish(patch: Partial<InteractionState>) {
    state = { ...state, ...patch }
    options.update(state)
  }

  function send(intent: Intent) {
    for (const command of machine.send(intent)) {
      switch (command.kind) {
        case 'set':
        case 'settle':
          publish({ transform: command.t })
          break
        case 'inertia': {
          const { minX, maxX, minY, maxY } = command.bounds

          // The host may add animation later; settling immediately keeps the image in bounds.
          publish({
            transform: {
              ...state.transform,
              x: clamp(state.transform.x, minX, maxX),
              y: clamp(state.transform.y, minY, maxY),
            },
          })

          break
        }
        case 'presence':
          publish({ presence: command.value })
          break
        case 'restorePresence':
          publish({ presence: 1 })
          break
        case 'dragging':
          publish({ dragging: command.value })
          break
        case 'track': {
          if (command.phase === 'move') {
            const edge =
              (options.index() === 0 && command.dx > 0) ||
              (options.index() === options.count() - 1 && command.dx < 0)

            publish({ trackOffset: edge ? command.dx * 0.25 : command.dx })
          } else if (command.phase === 'end') {
            const projected = command.dx + command.vx * 0.2
            const threshold = Math.min(100, view().w * 0.2)

            publish({ trackOffset: 0 })
            if (!command.cancelled && Math.abs(projected) > threshold) {
              options.navigate(
                clamp(
                  options.index() + (projected < 0 ? 1 : -1),
                  0,
                  Math.max(0, options.count() - 1),
                ),
              )
            }
          }

          break
        }
        case 'close':
          options.close()
          break
        case 'tap':
          options.tap(command)
          break
        case 'stop':
          break
      }
    }
  }

  function reset() {
    machine.send({ kind: 'reset' })
    state = {
      transform: identity(),
      presence: 1,
      trackOffset: 0,
      dragging: false,
    }

    options.update(state)
  }

  return { send, reset, fitted, current: () => state }
}

/** Synthesizes two points around a focal point for the shared pinch machine. */
export function pinchPoints(focal: XY, scale: number): [XY, XY] {
  const half = Math.max(0.001, scale) * 50

  return [
    { x: focal.x - half, y: focal.y },
    { x: focal.x + half, y: focal.y },
  ]
}
