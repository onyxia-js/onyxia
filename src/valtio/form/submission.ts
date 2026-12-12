import { type Snapshot, snapshot } from 'valtio/vanilla'
import type { Internal } from './state.js'
import type { Form, SubmissionAttempt } from './types.js'
import { equal, overlaps, read } from './values.js'

/** Coordinate a single active submission and discard stale server feedback. */
export function createSubmission<T extends object>(
  values: T,
  state: Internal<T>,
  getRevision: () => number,
  lastChanged: Map<string, number>,
  validate: () => Promise<boolean>,
  getForm: () => Form<T>,
) {
  let attemptId = 0

  function handleSubmit(
    callback: (
      values: Snapshot<T>,
      attempt: SubmissionAttempt<T>,
    ) => void | Promise<void>,
  ) {
    return async () => {
      if (state.isSubmitting) {
        return
      }

      const id = ++attemptId,
        atRevision = getRevision()

      state.isSubmitting = true
      state.submitCount++
      getForm().touchAll()
      try {
        if (
          !(await validate()) ||
          id !== attemptId ||
          atRevision !== getRevision()
        ) {
          return
        }

        const submitted = snapshot(values)
        const attempt: SubmissionAttempt<T> = {
          setError(path, issue) {
            if (
              id === attemptId &&
              ![...lastChanged].some(
                ([changedPath, changedAt]) =>
                  changedAt > atRevision && overlaps(path, changedPath),
              ) &&
              equal(read(values, path), read(submitted, path))
            ) {
              getForm().setError(path, issue, 'server')
            }
          },
          setFormError(issue) {
            if (id === attemptId && atRevision === getRevision()) {
              getForm().setFormError(issue, 'server')
            }
          },
        }

        await callback(submitted, attempt)
      } finally {
        if (id === attemptId) {
          state.isSubmitting = false
        }
      }
    }
  }

  return {
    handleSubmit,
    invalidate() {
      attemptId++
    },
  }
}
