import type { AppCommandInfo } from 'onyxia/app-commands'
import { isRecord } from '../protocol.js'

export function actionFields(action: Pick<AppCommandInfo, 'input'>) {
  const fields = action.input?.fields

  if (!isRecord(fields)) {
    return []
  }

  return Object.entries(fields).map(([name, field]) => ({
    name,
    type: typeof field?.type === 'string' ? field.type : 'value',
    description: typeof field?.description === 'string' ? field.description : undefined,
    defaultValue: field?.default,
  }))
}

export function initialArguments(action: Pick<AppCommandInfo, 'input'>) {
  const entries = actionFields(action).map(({ name, defaultValue }) => [name, defaultValue ?? null])

  return JSON.stringify(Object.fromEntries(entries), null, 2)
}

export function parseArguments(action: Pick<AppCommandInfo, 'input'>, input: string) {
  let value: unknown

  try {
    value = JSON.parse(input)
  } catch {
    return { error: 'Check the JSON syntax.' }
  }

  if (!isRecord(value)) {
    return { error: 'Enter a JSON object.' }
  }

  for (const { name, type, defaultValue } of actionFields(action)) {
    if (Object.hasOwn(value, name) ? value[name] === null : defaultValue === undefined) {
      return { error: `Enter a value for ${name} (${type}).` }
    }
  }

  return { value }
}
