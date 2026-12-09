import { describe, expect, it } from 'bun:test'
import {
  constrainCrop,
  containFrame,
  convertToPercentCrop,
  convertToPixelCrop,
  createCenteredCrop,
  dragCrop,
  fromNaturalCrop,
  getCropPixelBounds,
  toNaturalCrop,
} from '../src/image-crop/geometry.ts'

import { getDefaultCropTargetLayout } from '../src/image-crop/target-layout.ts'

import type { CropHandle, PixelCrop } from '../src/image-crop/types.ts'

const size = { width: 400, height: 300 }
const start: PixelCrop = { unit: 'px', x: 100, y: 80, width: 120, height: 80 }

describe('selection geometry', () => {
  it('excludes contain letterboxing and maps natural pixels in both directions', () => {
    expect(
      containFrame({ width: 400, height: 400 }, { width: 800, height: 400 }),
    ).toEqual({
      x: 0,
      y: 100,
      width: 400,
      height: 200,
    })

    const natural = toNaturalCrop(start, size, { width: 800, height: 600 })

    expect(natural).toEqual({
      unit: 'px',
      x: 200,
      y: 160,
      width: 240,
      height: 160,
    })

    expect(fromNaturalCrop(natural, { width: 800, height: 600 }, size)).toEqual(
      start,
    )
  })

  it('keeps percentage units relative to each displayed image axis', () => {
    expect(
      convertToPixelCrop(
        { unit: '%', x: 25, y: 10, width: 50, height: 50 },
        size,
      ),
    ).toEqual({
      unit: 'px',
      x: 100,
      y: 30,
      width: 200,
      height: 150,
    })

    expect(
      convertToPercentCrop(
        convertToPixelCrop(
          { unit: '%', x: 25, y: 10, width: 50, height: 50 },
          size,
        ),
        size,
      ),
    ).toEqual({ unit: '%', x: 25, y: 10, width: 50, height: 50 })
  })

  it('moves without resizing and clamps all image edges', () => {
    expect(dragCrop(start, 'move', -1000, 1000, size)).toEqual({
      ...start,
      x: 0,
      y: 220,
    })
  })

  it('preserves whole-pixel export edges when a resize changes no dimensions', () => {
    const image = { width: 640, height: 400 }
    const limits = { aspect: 9 / 16, maxWidth: 139 }
    const crop = constrainCrop(
      { unit: 'px', x: 8, y: 5, width: 139, height: 247 },
      image,
      limits,
    )

    const bounds = getCropPixelBounds(crop, image)

    expect(bounds?.y).toBe(5)
    for (const [dx, dy] of [
      [0, 0],
      [0, 20],
      [10, 0],
    ]) {
      const resized = dragCrop(crop, 'e', dx, dy, image, limits)

      expect(resized).toEqual(crop)
      expect(getCropPixelBounds(resized, image)).toEqual(bounds)
    }

    const wideLimits = { aspect: 21 / 9 }
    const wideCrop = constrainCrop(
      { unit: 'px', x: 1, y: 3, width: 22, height: 9 },
      image,
      wideLimits,
    )

    expect(dragCrop(wideCrop, 'n', 20, 0, image, wideLimits)).toEqual(wideCrop)
  })

  it('anchors the opposite corner and stops at minimum sizes without flipping', () => {
    expect(
      dragCrop(start, 'nw', 1000, 1000, size, { minWidth: 40, minHeight: 30 }),
    ).toEqual({
      unit: 'px',
      x: 180,
      y: 130,
      width: 40,
      height: 30,
    })

    expect(dragCrop(start, 'se', 1000, 1000, size)).toEqual({
      unit: 'px',
      x: 100,
      y: 80,
      width: 300,
      height: 220,
    })
  })

  it('keeps every handle bounded with aspect, min and max constraints', () => {
    for (const handle of [
      'n',
      'ne',
      'e',
      'se',
      's',
      'sw',
      'w',
      'nw',
    ] as CropHandle[]) {
      for (const dx of [-1000, -20, 0, 20, 1000]) {
        for (const dy of [-1000, -20, 0, 20, 1000]) {
          const result = dragCrop(start, handle, dx, dy, size, {
            aspect: 1.5,
            minWidth: 30,
            minHeight: 20,
            maxWidth: 200,
            maxHeight: 140,
          })

          expect(result.width / result.height).toBeCloseTo(1.5)
          expect(result.x).toBeGreaterThanOrEqual(0)
          expect(result.y).toBeGreaterThanOrEqual(0)
          expect(result.x + result.width).toBeLessThanOrEqual(400)
          expect(result.y + result.height).toBeLessThanOrEqual(300)
          expect(result.width).toBeGreaterThanOrEqual(30)
          expect(result.width).toBeLessThanOrEqual(200)
        }
      }
    }
  })

  it('resizes a locked corner continuously when drag axes oppose one another', () => {
    const square = { ...start, width: 80 }
    const options = { aspect: 1 }

    expect(dragCrop(square, 'se', 40, -39, size, options)).toEqual({
      ...square,
      width: 80.5,
      height: 80.5,
    })

    expect(dragCrop(square, 'se', 40, -41, size, options)).toEqual({
      ...square,
      width: 79.5,
      height: 79.5,
    })

    expect(dragCrop(square, 'nw', -20, -10, size, options)).toEqual({
      ...square,
      x: 85,
      y: 65,
      width: 95,
      height: 95,
    })

    expect(dragCrop(start, 'se', 26, 0, size, { aspect: 1.5 })).toEqual({
      ...start,
      width: 138,
      height: 92,
    })
  })

  it('expands side handles symmetrically on the other axis with aspect lock', () => {
    expect(dragCrop(start, 'e', 30, 0, size, { aspect: 1.5 })).toEqual({
      unit: 'px',
      x: 100,
      y: 70,
      width: 150,
      height: 100,
    })
  })

  it('sanitizes non-finite limits and frame sizes during a drag', () => {
    const collapsed = dragCrop(start, 'se', 20, 20, size, {
      maxWidth: Number.NaN,
      maxHeight: Number.NaN,
    })

    expect(collapsed).toEqual(
      constrainCrop(start, size, {
        maxWidth: Number.NaN,
        maxHeight: Number.NaN,
      }),
    )

    expect(
      Number.isFinite(
        collapsed.x + collapsed.y + collapsed.width + collapsed.height,
      ),
    ).toBe(true)

    for (const handle of ['move', 'nw', 'se'] as CropHandle[]) {
      const dragged = dragCrop(start, handle, 20, 20, {
        width: Number.NaN,
        height: Number.NaN,
      })

      expect(
        Number.isFinite(dragged.x + dragged.y + dragged.width + dragged.height),
      ).toBe(true)
    }
  })

  it('handles zero layout and impossible minimums without NaN', () => {
    expect(
      constrainCrop(
        start,
        { width: 0, height: 0 },
        { aspect: 2, minWidth: 100 },
      ),
    ).toEqual({
      unit: 'px',
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    })

    expect(convertToPercentCrop(start, { width: 0, height: 0 })).toEqual({
      unit: '%',
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    })
  })
})

it('centers the largest crop that satisfies aspect and size constraints', () => {
  expect(createCenteredCrop(size, { aspect: 2, maxHeight: 100 })).toEqual({
    unit: 'px',
    x: 100,
    y: 100,
    width: 200,
    height: 100,
  })

  expect(createCenteredCrop({ width: NaN, height: 0 })).toEqual({
    unit: 'px',
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  })
})

it('rounds the clipped edges outward for a pixel encoder', () => {
  expect(
    getCropPixelBounds(
      {
        unit: 'px',
        x: -1.25,
        y: 298.7,
        width: 4.5,
        height: 9,
      },
      size,
    ),
  ).toEqual({ unit: 'px', x: 0, y: 298, width: 4, height: 2 })

  expect(
    getCropPixelBounds(
      {
        unit: '%',
        x: 25,
        y: 25,
        width: 50,
        height: 50,
      },
      size,
    ),
  ).toEqual({ unit: 'px', x: 100, y: 75, width: 200, height: 150 })

  expect(getCropPixelBounds({ ...start, width: 0, x: 12.5 }, size)).toBeNull()
  expect(getCropPixelBounds({ ...start, x: 401 }, size)).toBeNull()
})

it('keeps whole-pixel percentage edges exact before export rounding', () => {
  const dimensions = { width: 1080, height: 2160 }
  const selection = { unit: '%', x: 45, y: 45, width: 45, height: 45 } as const
  const expected = { unit: 'px', x: 486, y: 972, width: 486, height: 972 }

  expect(convertToPixelCrop(selection, dimensions)).toEqual(expected)
  expect(getCropPixelBounds(selection, dimensions)).toEqual(expected)
  expect(
    getCropPixelBounds(constrainCrop(selection, dimensions), dimensions),
  ).toEqual(expected)

  expect(
    getCropPixelBounds({ ...selection, x: -10, y: 95 }, dimensions),
  ).toEqual({
    unit: 'px',
    x: 0,
    y: 2052,
    width: 378,
    height: 108,
  })
})

it('keeps aspect-locked height within its ceiling before export rounding', () => {
  const dimensions = { width: 1080, height: 2160 }
  const selection = { ...start, y: 0 }
  const limits = { aspect: 16 / 9, maxHeight: 5 }
  const fitted = constrainCrop(selection, dimensions, limits)
  const dragged = dragCrop(fitted, 'se', 20, 20, dimensions, limits)

  expect(fitted.height).toBe(5)
  expect(dragged.height).toBe(5)
  expect(getCropPixelBounds(dragged, dimensions)?.height).toBe(5)
})

it('keeps default handles and the center move area reachable at small sizes and at edges', () => {
  const handles = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

  for (const frame of [
    { width: 320, height: 200 },
    { width: 16, height: 8 },
  ]) {
    for (const selection of [
      { x: 0, y: 0, width: 0, height: 0 },
      { x: frame.width - 1, y: frame.height - 1, width: 1, height: 1 },
      { x: 0, y: 0, ...frame },
    ]) {
      const layout = getDefaultCropTargetLayout(frame, selection)
      const boxes = handles.map(layout.resize)
      const centerX = layout.move.x + layout.move.width / 2
      const centerY = layout.move.y + layout.move.height / 2

      for (const [index, box] of boxes.entries()) {
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.y).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(frame.width)
        expect(box.y + box.height).toBeLessThanOrEqual(frame.height)
        expect(
          centerX > box.x &&
            centerX < box.x + box.width &&
            centerY > box.y &&
            centerY < box.y + box.height,
        ).toBe(false)

        for (const other of boxes.slice(index + 1)) {
          const overlap =
            Math.min(box.x + box.width, other.x + other.width) -
            Math.max(box.x, other.x)

          const verticalOverlap =
            Math.min(box.y + box.height, other.y + other.height) -
            Math.max(box.y, other.y)

          expect(Math.min(overlap, verticalOverlap)).toBeLessThanOrEqual(1e-9)
        }
      }
    }
  }
})
