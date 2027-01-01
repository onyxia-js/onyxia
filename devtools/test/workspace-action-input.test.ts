import { expect, test } from 'bun:test'
import { initialArguments, parseArguments } from '../src/workspace/action-input.js'

const action = {
  input: {
    fields: {
      path: { type: 'string' },
      animate: { type: 'boolean', default: false },
      delay: { type: 'number', default: 0 },
    },
  },
} as const

test('live action arguments preserve defaults and require intentional values', () => {
  const initial = initialArguments(action)

  expect(JSON.parse(initial)).toEqual({ path: null, animate: false, delay: 0 })
  expect(parseArguments(action, initial).error).toContain('path')
  expect(parseArguments(action, '{}').error).toContain('path')
  expect(parseArguments(action, '{"path":"/"}')).toEqual({ value: { path: '/' } })
})

test('invalid JSON and non-object arguments explain how to recover', () => {
  expect(parseArguments(action, '{').error).toContain('syntax')
  expect(parseArguments(action, '[]').error).toContain('object')
})
