import { expect, test } from 'bun:test'
import { captureStyleCalls, maxStyleBytes, recordStyle } from '../src/style-calls.js'

test('class lists fit in full or leave room for smaller calls without retaining a stale value', () => {
  const read = captureStyleCalls(4096)
  const location = 'Card.tsx:8'
  const source = 'styles.card'
  const className = 'accent_青 '.repeat(80).trim()

  recordStyle('base', 'Base.tsx:1', 'styles.base')

  const base = read()

  expect(base).toHaveLength(1)
  recordStyle(className, location, source)
  expect(read()).toEqual([{ className, location, source }, ...base])
  recordStyle('青'.repeat(1500), location, source)
  expect(read()).toEqual(base)
  recordStyle('recovered', location, source)
  expect(read()[0].className).toBe('recovered')
  recordStyle('a'.repeat(maxStyleBytes + 1), location, source)
  expect(read()).toEqual(base)
})
