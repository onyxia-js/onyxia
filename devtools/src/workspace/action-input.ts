import type { AppCommandField, AppCommandInfo } from 'onyxia/app-commands'
import { isRecord } from '../protocol.js'

type Action = Pick<AppCommandInfo, 'input'>
type Scalar = string | number | boolean

export const valueTypes = {
  Text: 'string',
  Number: 'number',
  Switch: 'boolean',
  Group: 'object',
  List: 'array',
} as const

export type ValueType = keyof typeof valueTypes

export type ArgumentsDraft = Record<string, Argument>
export type Argument =
  | { kind: 'text'; numeric: boolean; hasDefault: boolean; text?: string }
  | { kind: 'switch'; checked: boolean }
  | { kind: 'choice'; hasDefault: boolean; options: Scalar[]; value?: Scalar }
  | { kind: 'group'; fields: ArgumentsDraft; nextType?: ValueType; propertyName?: string }
  | { kind: 'list'; items: Argument[]; nextType?: ValueType }
  | { kind: 'null' }

export type FieldIssue = { path: string; message: string }

export function displayCommands(items: readonly AppCommandInfo[]) {
  const commands = items.map((item) => ({
    ...item,
    group: (typeof item.group === 'string' && item.group.trim()) || 'General',
    editorKey: actionEditorKey(item),
  }))

  const byTitle = Map.groupBy(commands, (item) => item.title)

  return commands.map((item) => {
    const { title, group, id } = item
    const matches = byTitle.get(title)!

    if (matches.length === 1) {
      return { ...item, rowTitle: title }
    }

    // The list already has group headings. Menus and editors stand alone.
    const sameGroup = matches.some((other) => other !== item && other.group === group)
    const label = title + ' · ' + (sameGroup ? id : group)

    return { ...item, title: label, rowTitle: sameGroup ? label : title }
  })
}

// A reload can replace a command's fields in one snapshot without removing its ID.
export function actionEditorKey(action: Pick<AppCommandInfo, 'id' | 'input'>) {
  const fields = actionFields(action).map(([name, field]) => {
    const { default: value, ...schema } = field

    // Keep a started form when only the initial scalar value changes. Object and
    // list defaults can define the structure of the controls themselves.
    return scalar(value) ? [name, schema, typeof value] : [name, field]
  })

  return JSON.stringify([action.id, fields])
}

export function actionFields(action: Action) {
  return Object.entries(action.input?.fields ?? {})
}

function scalar(value: unknown): value is Scalar {
  return typeof value === 'string' || typeof value === 'boolean' || typeof value === 'number'
}

function inferField(value: unknown): AppCommandField {
  if (Array.isArray(value)) {
    return { type: 'array' }
  }

  if (isRecord(value)) {
    return { type: 'object' }
  }

  if (typeof value === 'boolean') {
    return { type: 'boolean' }
  }

  if (typeof value === 'number') {
    return { type: 'number' }
  }

  return { type: 'string' }
}

export function newArgument(field: AppCommandField, value: unknown = field.default): Argument {
  if (Array.isArray(field.enum)) {
    return {
      kind: 'choice',
      hasDefault: scalar(value),
      options: field.enum.filter(scalar),
      value: scalar(value) ? value : undefined,
    }
  }

  if (field.type === 'boolean') {
    return { kind: 'switch', checked: value === true }
  }

  if (field.type === 'array') {
    const items = Array.isArray(value) ? value : []

    return {
      kind: 'list',
      items: items.map((item) => newArgument(field.items ?? inferField(item), item)),
    }
  }

  if (field.type === 'object') {
    const values = isRecord(value) ? value : {}
    const fields =
      field.fields ??
      Object.fromEntries(Object.entries(values).map(([name, item]) => [name, inferField(item)]))

    return {
      kind: 'group',
      fields: Object.fromEntries(
        Object.entries(fields).map(([name, child]) => [
          name,
          newArgument(child, Object.hasOwn(values, name) ? values[name] : undefined),
        ]),
      ),
    }
  }

  if (value === null) {
    return { kind: 'null' }
  }

  return {
    kind: 'text',
    numeric: field.type === 'integer' || field.type === 'number',
    // A default can come from the parent object or list, outside the child schema.
    hasDefault: scalar(value),
    text: scalar(value) ? String(value) : undefined,
  }
}

export function initialArguments(action: Action): ArgumentsDraft {
  return Object.fromEntries(actionFields(action).map(([name, field]) => [name, newArgument(field)]))
}

// A literal "a.b" must not share a label or validation target with b inside a.
// A trailing number can also collide with a list item such as "People 1".
export function argumentPath(name: string, parent = '') {
  if (!name || /[.\[\]"]| \d+$/.test(name)) {
    return parent + '[' + JSON.stringify(name) + ']'
  }

  return parent ? parent + '.' + name : name
}

export function parseArguments(
  action: Action,
  input: ArgumentsDraft,
): { value?: Record<string, unknown>; error?: FieldIssue } {
  let error: FieldIssue | undefined

  function read(field: AppCommandField, draft: Argument, path: string): unknown {
    function invalid(message: string) {
      error ??= { path, message }
    }

    if (draft.kind === 'group') {
      if (draft.propertyName?.trim()) {
        return invalid('Add the property or clear its name before running.')
      }

      return Object.fromEntries(
        Object.entries(draft.fields).map(([key, child]) => [
          key,
          read(field.fields?.[key] ?? { type: 'string' }, child, argumentPath(key, path)),
        ]),
      )
    }

    if (draft.kind === 'list') {
      if (field.minItems !== undefined && draft.items.length < field.minItems) {
        const missing = field.minItems - draft.items.length

        return invalid(
          `Add ${missing}${draft.items.length ? ' more' : ''} ${missing === 1 ? 'item' : 'items'}.`,
        )
      }

      if (field.maxItems !== undefined && draft.items.length > field.maxItems) {
        const extra = draft.items.length - field.maxItems

        return invalid(`Remove ${extra} ${extra === 1 ? 'item' : 'items'}.`)
      }

      return draft.items.map((item, i) =>
        read(field.items ?? { type: 'string' }, item, `${path} ${i + 1}`),
      )
    }

    if (draft.kind === 'switch') {
      return draft.checked
    }

    if (draft.kind === 'null') {
      return null
    }

    if (draft.kind === 'choice') {
      if (draft.value === undefined || !draft.options.includes(draft.value)) {
        return invalid('Choose a value.')
      }

      return draft.value
    }

    const text = draft.text
    const numeric = draft.numeric

    if (text === undefined || (numeric ? !text.trim() : text === '' && !draft.hasDefault)) {
      if (!numeric) {
        return invalid('Enter text.')
      }

      return invalid(field.type === 'integer' ? 'Enter a whole number.' : 'Enter a number.')
    }

    if (numeric) {
      const number = Number(text)

      if (!Number.isFinite(number)) {
        return invalid('Enter a number.')
      }

      if (field.type === 'integer' && !Number.isInteger(number)) {
        return invalid('Enter a whole number.')
      }

      if (field.minimum !== undefined && number < field.minimum) {
        return invalid(`Use ${field.minimum} or more.`)
      }

      if (field.maximum !== undefined && number > field.maximum) {
        return invalid(`Use ${field.maximum} or less.`)
      }

      return number
    }

    if (field.minLength !== undefined && text.length < field.minLength) {
      return invalid(
        `Use at least ${field.minLength} ${field.minLength === 1 ? 'character' : 'characters'}.`,
      )
    }

    if (field.maxLength !== undefined && text.length > field.maxLength) {
      return invalid(
        `Use at most ${field.maxLength} ${field.maxLength === 1 ? 'character' : 'characters'}.`,
      )
    }

    return text
  }

  const value = Object.fromEntries(
    actionFields(action).map(([name, field]) => [
      name,
      read(
        field,
        Object.hasOwn(input, name) ? input[name] : newArgument(field),
        argumentPath(name),
      ),
    ]),
  )

  return error ? { error } : { value }
}
