import { expect, test } from 'bun:test'
import { measureTrigger } from '../../src/lightbox/trigger-geometry'

test('falls back to trigger bounds when a native host has no computed styles', () => {
  const trigger = {
    ownerDocument: {},
    getBoundingClientRect: () => ({ left: 12, top: 24, width: 50, height: 60 }),
  } as unknown as HTMLElement

  expect(measureTrigger(trigger)).toEqual({
    trigger: { x: 12, y: 24, w: 50, h: 60 },
  })
})
