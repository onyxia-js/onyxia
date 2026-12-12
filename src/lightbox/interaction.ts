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
  update(state: InteractionState, patch: Partial<InteractionState>): void
  motion?: {
    read(): Pick<InteractionState, 'transform' | 'presence'>
    stop(): void
    settle(target: Transform): Promise<boolean>
    inertia(
      velocity: XY,
      bounds: { minX: number; maxX: number; minY: number; maxY: number },
    ): Promise<boolean>
    restorePresence(): Promise<boolean>
    track?(target: number): Promise<boolean>
  }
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

  let transformGeneration = 0
  let presenceGeneration = 0
  let trackGeneration = 0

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
    transform: () => options.motion?.read().transform ?? state.transform,
    maxZoom: () => Math.max(1, options.maxZoom()),
    itemCount: options.count,
    interactive: options.interactive,
  })

  function publish(patch: Partial<InteractionState>) {
    state = { ...state, ...patch }
    options.update(state, patch)
  }

  function stop() {
    transformGeneration++
    presenceGeneration++
    trackGeneration++
    options.motion?.stop()
    if (options.motion) {
      publish({ ...options.motion.read(), trackOffset: 0 })
    }
  }

  function finishTransform(work: Promise<boolean>) {
    const generation = ++transformGeneration

    void work.then((finished) => {
      if (finished && generation === transformGeneration && options.motion) {
        publish({ transform: options.motion.read().transform })
      }
    })
  }

  function send(intent: Intent) {
    for (const command of machine.send(intent)) {
      switch (command.kind) {
        case 'set':
          publish({ transform: command.t })
          break
        case 'settle':
          if (options.motion) {
            finishTransform(options.motion.settle(command.t))
          } else {
            publish({ transform: command.t })
          }

          break
        case 'inertia': {
          const { minX, maxX, minY, maxY } = command.bounds

          if (options.motion) {
            finishTransform(
              options.motion.inertia(command.velocity, command.bounds),
            )
          } else {
            publish({
              transform: {
                ...state.transform,
                x: clamp(state.transform.x, minX, maxX),
                y: clamp(state.transform.y, minY, maxY),
              },
            })
          }

          break
        }
        case 'presence':
          publish({ presence: command.value })
          break
        case 'restorePresence':
          if (options.motion) {
            const generation = ++presenceGeneration

            void options.motion.restorePresence().then((finished) => {
              if (finished && generation === presenceGeneration) {
                publish({ presence: 1 })
              }
            })
          } else {
            publish({ presence: 1 })
          }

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

            const from = options.index()
            const destination =
              !command.cancelled && Math.abs(projected) > threshold
                ? clamp(
                    from + (projected < 0 ? 1 : -1),
                    0,
                    Math.max(0, options.count() - 1),
                  )
                : from

            const target =
              destination === from
                ? 0
                : destination > from
                  ? -view().w
                  : view().w

            const track = options.motion?.track

            if (track) {
              const generation = ++trackGeneration

              void track(target).then((finished) => {
                if (!finished || generation !== trackGeneration) {
                  return
                }

                if (
                  options.interactive() &&
                  options.index() === from &&
                  destination !== from
                ) {
                  options.navigate(destination)
                }

                publish({ trackOffset: 0 })
              })
            } else {
              publish({ trackOffset: 0 })
              if (destination !== from) {
                options.navigate(destination)
              }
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
          stop()
          break
      }
    }
  }

  function reset() {
    stop()
    machine.send({ kind: 'reset' })
    state = {
      transform: identity(),
      presence: 1,
      trackOffset: 0,
      dragging: false,
    }

    options.update(state, state)
  }

  function dispose() {
    transformGeneration++
    presenceGeneration++
    trackGeneration++
    options.motion?.stop()
    machine.send({ kind: 'reset' })
  }

  return { send, reset, dispose, fitted, current: () => state }
}

/** Synthesizes two points around a focal point for the shared pinch machine. */
export function pinchPoints(focal: XY, scale: number): [XY, XY] {
  const half = Math.max(0.001, scale) * 50

  return [
    { x: focal.x - half, y: focal.y },
    { x: focal.x + half, y: focal.y },
  ]
}
