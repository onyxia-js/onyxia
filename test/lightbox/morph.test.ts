import { expect, test } from 'bun:test'
import { createMorphPlan } from '../../src/lightbox/morph'

const viewport = { x: 20, y: 30, w: 400, h: 300 }

test('maps a cropped thumbnail into the viewport and interpolates to a fitted image', () => {
  const plan = createMorphPlan({
    trigger: { x: 70, y: 80, w: 100, h: 100 },
    viewport,
    imageWidth: 400,
    imageHeight: 200,
    radius: 12,
  })

  expect(plan?.from).toEqual({
    img: { x: 0, y: 50, w: 200, h: 100 },
    clip: { x: 50, y: 50, w: 100, h: 100 },
    radius: 12,
    opacity: 1,
  })

  expect(plan?.to).toEqual({
    img: { x: 0, y: 50, w: 400, h: 200 },
    clip: { x: 0, y: 50, w: 400, h: 200 },
    radius: 0,
    opacity: 1,
  })

  expect(plan?.sample(0.5).clip).toEqual({ x: 25, y: 50, w: 250, h: 150 })
  expect(plan?.sample(-2)).toEqual(plan?.from)
  expect(plan?.sample(2)).toEqual(plan?.to)
})

test('respects visible ancestor clipping and contain-fitted thumbnail geometry', () => {
  const plan = createMorphPlan({
    trigger: { x: 70, y: 80, w: 100, h: 100 },
    visible: { x: 100, y: 80, w: 70, h: 100 },
    viewport,
    imageWidth: 400,
    imageHeight: 200,
    objectFit: 'contain',
    radius: 100,
  })

  expect(plan?.from.clip).toEqual({ x: 80, y: 75, w: 70, h: 50 })
  expect(plan?.from.radius).toBe(25)
})

test('does not animate missing, invalid or offscreen geometry', () => {
  const base = { viewport, imageWidth: 400, imageHeight: 200 }

  expect(
    createMorphPlan({ ...base, trigger: { x: 500, y: 500, w: 40, h: 40 } }),
  ).toBeNull()

  expect(
    createMorphPlan({ ...base, trigger: { x: 30, y: 40, w: 0, h: 40 } }),
  ).toBeNull()

  expect(
    createMorphPlan({
      ...base,
      imageWidth: NaN,
      trigger: { x: 30, y: 40, w: 40, h: 40 },
    }),
  ).toBeNull()
})

test('fits a thumbnail image inside its separately measured trigger', () => {
  const plan = createMorphPlan({
    trigger: { x: 70, y: 80, w: 120, h: 120 },
    image: { x: 80, y: 90, w: 80, h: 80 },
    visible: { x: 80, y: 90, w: 60, h: 80 },
    viewport,
    imageWidth: 400,
    imageHeight: 200,
    objectFit: 'cover',
    objectPosition: [0, 1],
  })

  expect(plan?.from.img).toEqual({ x: 60, y: 60, w: 160, h: 80 })
  expect(plan?.from.clip).toEqual({ x: 60, y: 60, w: 60, h: 80 })
})
