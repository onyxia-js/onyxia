import { expect, test } from 'bun:test'
import { generatePath } from '@lisse/core/path'
import { createShadowLayers } from '../src/smooth-corners/shadows.tsx'

const corners = {
  topLeft: { radius: 12, curve: 'arc' },
  bottomRight: 8,
} as const

const width = 80
const height = 40
const path = generatePath(width, height, corners)

test('shadow spread changes the outline and keeps it aligned to the surface', () => {
  const layers = createShadowLayers(
    {
      inner: { color: 'black', spread: 2, offsetY: 3 },
      outer: { color: 'black', spread: 2, offsetX: 1, blur: 4 },
    },
    corners,
    path,
    width,
    height,
  )

  expect(layers.inner[0]).toMatchObject({
    path: generatePath(76, 36, {
      topLeft: { radius: 10, curve: 'arc' },
      bottomRight: 6,
    }),
    transform: 'translate(2 5)',
  })

  expect(layers.outer[0]).toMatchObject({
    path: generatePath(84, 44, {
      topLeft: { radius: 14, curve: 'arc' },
      bottomRight: 10,
    }),
    transform: 'translate(-1 -2)',
    filter: 'blur(4px)',
    pad: 15,
  })
})

test('shadow layers paint back to front and handle an outline that collapses', () => {
  const layers = createShadowLayers(
    {
      inner: { color: 'black', spread: 20 },
      outer: [
        { color: 'red' },
        { color: 'green', spread: -20 },
        { color: 'blue' },
      ],
    },
    corners,
    path,
    width,
    height,
  )

  expect(layers.inner).toHaveLength(1)
  expect(layers.inner[0]?.path).toBeUndefined()
  expect(layers.outer.map((layer) => layer.color)).toEqual(['blue', 'red'])
  expect(layers.outer.every((layer) => layer.path === path)).toBe(true)
})
