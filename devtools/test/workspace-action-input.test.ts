import { expect, test } from 'bun:test'
import {
  actionEditorKey,
  initialArguments,
  newArgument,
  parseArguments,
} from '../src/workspace/action-input.js'

const action = {
  input: {
    fields: {
      path: { type: 'string' },
      animate: { type: 'boolean', default: false },
      delay: { type: 'number', default: 0 },
    },
  },
} as const

test('a missing field identifies the control while preserving zero and false defaults', () => {
  const draft = initialArguments(action)

  expect(parseArguments(action, draft).error?.path).toBe('path')
  draft.path = newArgument({ type: 'string' }, '/')
  expect(parseArguments(action, draft)).toEqual({ value: { path: '/', animate: false, delay: 0 } })
})

test('preserves typed values in open-ended object and list fields', () => {
  const payload = {
    tags: ['', '1', 1, false, null],
    options: { note: '', value: 0, visible: true },
  }

  const command = { input: { fields: { payload: { type: 'object', default: payload } } } } as const

  expect(parseArguments(command, initialArguments(command))).toEqual({ value: { payload } })
})

test('list validation locates the invalid nested field and accepts a corrected draft', () => {
  const command = {
    input: {
      fields: {
        rows: {
          type: 'array',
          minItems: 1,
          items: { type: 'object', fields: { count: { type: 'integer', minimum: 0 } } },
        },
      },
    },
  } as const

  const draft = initialArguments(command)

  expect(parseArguments(command, draft).error?.path).toBe('rows')
  for (const count of [1.5, -1, Infinity]) {
    draft.rows = newArgument(command.input.fields.rows, [{ count }])
    expect(parseArguments(command, draft).error?.path).toBe('rows 1.count')
  }

  draft.rows = newArgument(command.input.fields.rows, [{ count: 0 }])
  expect(parseArguments(command, draft)).toEqual({ value: { rows: [{ count: 0 }] } })
})

test('literal list-like names do not share an error target with an indexed field', () => {
  const command = {
    input: {
      fields: {
        'items 1': { type: 'string' },
        items: { type: 'array', items: { type: 'string' } },
      },
    },
  } as const

  const draft = initialArguments(command)

  expect(parseArguments(command, draft).error?.path).toBe('["items 1"]')
  draft['items 1'] = newArgument({ type: 'string' }, 'First')
  draft.items = { kind: 'list', items: [newArgument({ type: 'string' })] }
  expect(parseArguments(command, draft).error?.path).toBe('items 1')
})

test('an enum requires a selection and retains the selected primitive type', () => {
  const field = { type: 'integer', enum: [1, 2] } as const
  const command = { input: { fields: { level: field } } }
  const draft = initialArguments(command)

  expect(parseArguments(command, draft).error?.path).toBe('level')
  draft.level = newArgument(field, 2)
  expect(parseArguments(command, draft)).toEqual({ value: { level: 2 } })
})

test('editor identity keeps scalar edits but resets for changed controls and inferred properties', () => {
  const key = (value: unknown, options = ['CSV', 'PDF']) =>
    actionEditorKey({
      id: 'report.export',
      input: {
        fields: {
          Format: { type: 'string', enum: options, default: value },
        },
      },
    })

  expect(key('CSV')).toBe(key('PDF'))
  expect(key('CSV')).not.toBe(key('CSV', ['CSV', 'Markdown']))
  expect(key('CSV')).not.toBe(key(undefined))

  const group = (value: Record<string, unknown>) =>
    actionEditorKey({
      id: 'report.export',
      input: { fields: { Options: { type: 'object', default: value } } },
    })

  expect(group({ format: 'PDF' })).not.toBe(group({ charts: true }))
})
