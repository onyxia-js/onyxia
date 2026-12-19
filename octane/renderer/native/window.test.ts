import { test, expect } from 'bun:test'
import { rowWindow, rowHeight } from '../window'

test('fixed rows preserve total height at either edge and during a partial scroll', () => {
  for (const count of [0, 1, 4, 10000]) {
    for (const offset of [-40, 0, 13, 5200, 520080]) {
      const { before, after, first, end } = rowWindow(count, offset, 208)

      expect(before + (end - first) * rowHeight + after).toBe(count * rowHeight)
      expect(end - first).toBeLessThanOrEqual(11)
      expect(first).toBeGreaterThanOrEqual(0)
      expect(end).toBeLessThanOrEqual(count)
    }
  }

  expect(rowWindow(10000, 5201, 208, 0)).toEqual({
    first: 100,
    end: 105,
    before: 5200,
    after: 9895 * 52,
  })

  expect(rowWindow(10000, 520080, 208).first).toBe(9993)
  expect(() => rowWindow(3, 0, 0)).toThrow()
  expect(() => rowWindow(3, 0, 100, -1)).toThrow()
})
