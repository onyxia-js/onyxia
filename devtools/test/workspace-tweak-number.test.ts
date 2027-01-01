import { expect, test } from 'bun:test'
import { parseTweakNumber } from '../src/workspace/tweak-number.js'

test('exact numeric drafts report bounds and keep both endpoints valid', () => {
  const input = { type: 'number', min: 0, max: 2.5 } as const

  expect(parseTweakNumber('', input).error).toBe('Enter a number.')
  expect(parseTweakNumber('Infinity', input).error).toBe('Enter a number.')
  expect(parseTweakNumber('-1', input).error).toContain('at least 0')
  expect(parseTweakNumber('3', input).error).toContain('no greater than 2.5')
  expect(parseTweakNumber('0', input)).toEqual({ value: 0 })
  expect(parseTweakNumber('2.5', input)).toEqual({ value: 2.5 })
})
