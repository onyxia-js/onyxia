import type { FieldState, FormIssue, ValidationStatus } from './types.js'
import { equal, parts, read } from './values.js'

export type Meta = { touched: boolean; checked: boolean; issues: FormIssue[] }
export type Internal<T extends object> = {
  values: T
  baseline: T
  fields: Record<string, Meta>
  formIssues: FormIssue[]
  status: ValidationStatus
  validationError: unknown
  isSubmitting: boolean
  submitCount: number
}

export function primary(issues: readonly FormIssue[]) {
  return (
    issues.find((i) => i.source === 'manual') ??
    issues.find((i) => i.source === 'server') ??
    issues[0] ??
    null
  )
}

export function meta<T extends object>(state: Internal<T>, path: string): Meta {
  parts(path)
  if (!Object.hasOwn(state.fields, path)) {
    state.fields[path] = { touched: false, checked: false, issues: [] }
  }

  return state.fields[path]
}

export function field<T extends object>(
  state: Internal<T>,
  path: string,
): FieldState<unknown> {
  const item = state.fields[path]
  const issues = item?.issues ?? []

  return {
    value: read(state.values, path),
    dirty: !equal(read(state.values, path), read(state.baseline, path)),
    touched: item?.touched ?? false,
    issues,
    error: primary(issues),
  }
}
