import { expect, test } from 'bun:test'
import { createInteraction, pinchPoints } from '../../src/lightbox/interaction'

function setup() {
  let index = 1
  let closed = 0
  const viewer = createInteraction({
    size: () => ({ width: 400, height: 300 }),
    imageSize: () => ({ width: 800, height: 400 }),
    count: () => 3,
    index: () => index,
    maxZoom: () => 4,
    interactive: () => true,
    update: () => {},
    navigate: (next) => {
      index = next
    },
    close: () => {
      closed++
    },
    tap: () => {},
  })

  return { viewer, index: () => index, closed: () => closed }
}

test('a cancelled swipe restores the track without changing the index', () => {
  const { viewer, index } = setup()

  viewer.send({ kind: 'panStart', at: { x: 200, y: 100 }, pointer: 'touch' })
  viewer.send({ kind: 'panMove', at: { x: 100, y: 100 } })
  viewer.send({ kind: 'panMove', at: { x: 50, y: 100 } })
  expect(viewer.current().trackOffset).toBe(-150)
  viewer.send({
    kind: 'panEnd',
    at: { x: 50, y: 100 },
    velocity: { x: -400, y: 0 },
    cancelled: true,
  })

  expect(index()).toBe(1)
  expect(viewer.current().trackOffset).toBe(0)
})

test('pinch zoom settles and reset removes state between slides', () => {
  const { viewer } = setup()
  const focal = { x: 200, y: 150 }
  const [a, b] = pinchPoints(focal, 1)

  viewer.send({ kind: 'pinchStart', a, b })

  const [c, d] = pinchPoints(focal, 2)

  viewer.send({ kind: 'pinchMove', a: c, b: d })
  viewer.send({ kind: 'pinchEnd', cancelled: false })
  expect(viewer.current().transform.scale).toBe(2)
  viewer.reset()
  expect(viewer.current().transform).toEqual({ x: 0, y: 0, scale: 1 })
})

test('a completed swipe changes page only once', () => {
  const { viewer, index } = setup()

  viewer.send({ kind: 'panStart', at: { x: 200, y: 100 }, pointer: 'touch' })
  viewer.send({ kind: 'panMove', at: { x: 50, y: 100 } })
  viewer.send({
    kind: 'panEnd',
    at: { x: 50, y: 100 },
    velocity: { x: 0, y: 0 },
    cancelled: false,
  })

  expect(index()).toBe(2)
  viewer.send({
    kind: 'panEnd',
    at: { x: 50, y: 100 },
    velocity: { x: 0, y: 0 },
    cancelled: false,
  })

  expect(index()).toBe(2)
})

test('an interrupted settle cannot overwrite a newer gesture or reset', async () => {
  let live = { transform: { x: 0, y: 0, scale: 1 }, presence: 1 }
  const completions: ((finished: boolean) => void)[] = []
  const pending = () =>
    new Promise<boolean>((resolve) => completions.push(resolve))

  const viewer = createInteraction({
    size: () => ({ width: 400, height: 300 }),
    imageSize: () => ({ width: 800, height: 400 }),
    count: () => 2,
    index: () => 0,
    maxZoom: () => 4,
    interactive: () => true,
    update: (_state, patch) => {
      live = { ...live, ...patch }
    },
    navigate: () => {},
    close: () => {},
    tap: () => {},
    motion: {
      read: () => live,
      stop: () => {},
      settle: () => pending(),
      inertia: () => pending(),
      restorePresence: () => pending(),
    },
  })

  viewer.send({ kind: 'zoomBy', factor: 2 })
  live = { ...live, transform: { x: -40, y: -20, scale: 1.4 } }
  viewer.send({ kind: 'panStart', at: { x: 200, y: 150 }, pointer: 'touch' })
  completions[0]!(true)
  await Promise.resolve()
  expect(viewer.current().transform.scale).toBe(1.4)
  viewer.send({ kind: 'zoomBy', factor: 1.5 })
  viewer.reset()
  live = { ...live, transform: { x: -200, y: -100, scale: 2 } }
  completions[1]!(true)
  await Promise.resolve()
  expect(viewer.current().transform).toEqual({ x: 0, y: 0, scale: 1 })
})

test('page transition commits once and discards interrupted completions', async () => {
  let index = 1
  const requests: number[] = []
  const targets: number[] = []
  const completions: ((finished: boolean) => void)[] = []
  const viewer = createInteraction({
    size: () => ({ width: 400, height: 300 }),
    imageSize: () => ({ width: 800, height: 400 }),
    count: () => 4,
    index: () => index,
    maxZoom: () => 4,
    interactive: () => true,
    update: () => {},
    navigate: (next) => {
      requests.push(next)
      index = next
    },
    close: () => {},
    tap: () => {},
    motion: {
      read: () => ({ transform: { x: 0, y: 0, scale: 1 }, presence: 1 }),
      stop: () => {},
      settle: async () => true,
      inertia: async () => true,
      restorePresence: async () => true,
      track: (target) => {
        targets.push(target)
        return new Promise((resolve) => completions.push(resolve))
      },
    },
  })

  const swipe = () => {
    viewer.send({ kind: 'panStart', at: { x: 200, y: 100 }, pointer: 'touch' })
    viewer.send({ kind: 'panMove', at: { x: 100, y: 100 } })
    viewer.send({ kind: 'panMove', at: { x: 50, y: 100 } })
    viewer.send({
      kind: 'panEnd',
      at: { x: 50, y: 100 },
      velocity: { x: 0, y: 0 },
      cancelled: false,
    })
  }

  swipe()
  expect(targets).toEqual([-400])
  expect(requests).toEqual([])
  completions[0]!(true)
  await Promise.resolve()
  expect(requests).toEqual([2])
  expect(viewer.current().trackOffset).toBe(0)

  swipe()
  viewer.send({ kind: 'panStart', at: { x: 200, y: 100 }, pointer: 'touch' })
  completions[1]!(true)
  await Promise.resolve()
  expect(requests).toEqual([2])
  expect(viewer.current().trackOffset).toBe(0)

  swipe()
  index = 0
  completions[2]!(true)
  await Promise.resolve()
  expect(requests).toEqual([2])
})
