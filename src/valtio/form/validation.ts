import { snapshot } from 'valtio/vanilla'
import { type Internal, meta } from './state.js'
import type { CreateFormOptions, FormIssueInput } from './types.js'
import { leaves } from './values.js'

/** Owns validation scheduling and rejects results for superseded checks. */
export function createValidation<T extends object>(
  values: T,
  state: Internal<T>,
  options: CreateFormOptions<T>,
  getRevision: () => number,
) {
  let validationId = 0
  let scheduleId = 0
  const pendingValidations = new Map<number, string | undefined>()

  async function runValidation(path?: string): Promise<boolean> {
    ++scheduleId

    const id = ++validationId,
      atRevision = getRevision()

    const input = snapshot(values)

    for (const [pendingId, pendingPath] of pendingValidations) {
      if (!path || !pendingPath || pendingPath === path) {
        pendingValidations.delete(pendingId)
      }
    }

    pendingValidations.set(id, path)

    state.status = 'validating'
    state.validationError = null
    try {
      const result = (await options.validate?.(input)) ?? {}

      if (!pendingValidations.has(id) || atRevision !== getRevision()) {
        return false
      }

      pendingValidations.delete(id)

      if (path) {
        const item = meta(state, path)

        item.checked = true
        item.issues = item.issues.filter(
          (issue) => issue.source !== 'validation',
        )

        const issue = (result as Record<string, FormIssueInput | null>)[path]

        if (issue) {
          item.issues.push({ ...issue, source: 'validation' })
        }

        state.status = pendingValidations.size ? 'validating' : 'unchecked'
        return item.issues.length === 0
      }

      for (const item of Object.values(state.fields)) {
        item.checked = true
        item.issues = item.issues.filter(
          (issue) => issue.source !== 'validation',
        )
      }

      state.formIssues = state.formIssues.filter(
        (issue) => issue.source !== 'validation',
      )

      for (const [key, issue] of Object.entries(
        result as Record<string, FormIssueInput | null | undefined>,
      )) {
        if (!issue) {
          continue
        }

        if (key === '$form') {
          state.formIssues.push({ ...issue, source: 'validation' })
        } else {
          const item = meta(state, key)

          item.checked = true
          item.issues.push({ ...issue, source: 'validation' })
        }
      }

      for (const key of leaves(values)) {
        meta(state, key).checked = true
      }

      const valid =
        state.formIssues.length === 0 &&
        Object.values(state.fields).every((item) => !item.issues.length)

      state.status = valid ? 'valid' : 'invalid'
      return valid
    } catch (error) {
      if (pendingValidations.delete(id) && atRevision === getRevision()) {
        state.status = pendingValidations.size ? 'validating' : 'unchecked'
        state.validationError = error
      }

      throw error
    }
  }

  function invalidate(cancelScheduled = false) {
    validationId++
    pendingValidations.clear()
    if (cancelScheduled) {
      scheduleId++
    }
  }

  function schedule() {
    const scheduled = ++scheduleId

    queueMicrotask(() => {
      if (scheduled === scheduleId) {
        void runValidation().catch(() => {})
      }
    })
  }

  return { run: runValidation, invalidate, schedule }
}
