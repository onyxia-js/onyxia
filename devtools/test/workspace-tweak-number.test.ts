import { expect, test } from 'bun:test'
import { parseTweakNumber, stepTweakNumber } from '../src/workspace/tweak-number.js'

test('exact numeric drafts report bounds and keep both endpoints valid', () => {
  const input = { type: 'number', min: 0, max: 2.5 } as const

  expect(parseTweakNumber('', input).error).toBe('Enter a number.')
  expect(parseTweakNumber('Infinity', input).error).toBe('Enter a number.')
  expect(parseTweakNumber('-1', input).error).toContain('at least 0')
  expect(parseTweakNumber('3', input).error).toContain('no greater than 2.5')
  expect(parseTweakNumber('0', input)).toEqual({ value: 0 })
  expect(parseTweakNumber('2.5', input)).toEqual({ value: 2.5 })
})

test('decimal steps retain off-grid values and handle exponential notation', () => {
  expect(stepTweakNumber(0.2, 0.1)).toBe(0.3)
  expect(stepTweakNumber(0.3, -0.1)).toBe(0.2)
  expect(stepTweakNumber(0.105, 0.1)).toBe(0.205)
  expect(stepTweakNumber(-0.2, -0.1)).toBe(-0.3)
  expect(stepTweakNumber(1e-7, 2e-7)).toBe(3e-7)
  expect(stepTweakNumber(1e-110, 1e-110)).toBe(2e-110)
  expect(stepTweakNumber(10_000_000_000_000, 1)).toBe(10_000_000_000_001)
})
