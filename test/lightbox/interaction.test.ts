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
