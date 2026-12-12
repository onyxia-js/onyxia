import { useSnapshot } from 'valtio/react'
import { proxy, type Snapshot, snapshot, subscribe } from 'valtio/vanilla'
import { registerFormState } from './registry.js'
import { field, type Internal, meta, primary } from './state.js'
import { createSubmission } from './submission.js'
import type {
  CreateFormOptions,
  FieldState,
  FieldValue,
  Form,
  FormIssue,
  FormState,
} from './types.js'

import { createValidation } from './validation.js'
import {
  allPaths,
  changed,
  clone,
  equal,
  leaves,
  objectReferences,
  overlaps,
  write,
} from './values.js'

/** Create an independent headless form controller for a plain object draft. */
export function createForm<T extends object>(
  options: CreateFormOptions<T>,
): Form<T> {
  if (Array.isArray(options.initialValues)) {
    throw new Error('Form initial values must be a plain object')
  }

  const values = proxy(clone(options.initialValues))
  const state = proxy<Internal<T>>({
    values,
    baseline: clone(options.initialValues),
    fields: {},
    formIssues: [],
    status: 'unchecked',
    validationError: null,
    isSubmitting: false,
    submitCount: 0,
  })

  let previous = snapshot(values)
  let previousObjects = objectReferences(values)
  let revision = 0

  const lastChanged = new Map<string, number>()
  const validation = createValidation(values, state, options, () => revision)
  const submission = createSubmission(
    values,
    state,
    () => revision,
    lastChanged,
    () => validation.run(),
    () => form,
  )

  let resetting = false

  subscribe(
    values,
    () => {
      if (resetting) {
        return
      }

      const current = snapshot(values)
      const paths = changed(previous, current)
      const currentObjects = objectReferences(values)

      for (const [path, reference] of previousObjects) {
        if (path && currentObjects.get(path) !== reference) {
          paths.push(path)
        }
      }

      previous = current
      previousObjects = currentObjects
      if (!paths.length) {
        return
      }

      revision++
      for (const path of paths) {
        lastChanged.set(path, revision)
      }

      validation.invalidate()
      state.status = 'unchecked'
      state.validationError = null
      state.formIssues = state.formIssues.filter(
        (issue) => issue.source !== 'server' && issue.source !== 'validation',
      )

      for (const [path, item] of Object.entries(state.fields)) {
        if (paths.some((p) => overlaps(p, path))) {
          if (paths.some((p) => p !== path && path.startsWith(`${p}.`))) {
            delete state.fields[path]
          } else {
            item.issues = item.issues.filter(
              (issue) => issue.source === 'manual',
            )
          }
        } else {
          item.issues = item.issues.filter(
            (issue) => issue.source !== 'validation',
          )
        }
      }

      if (
        paths.some((path) =>
          [...new Set([...leaves(values), ...Object.keys(state.fields)])].some(
            (key) =>
              overlaps(path, key) &&
              (state.fields[key]?.checked
                ? (options.revalidateOn ?? 'change')
                : (options.validateOn ?? 'blur')) === 'change',
          ),
        )
      ) {
        validation.schedule()
      }
    },
    true,
  )

  function getState(source: Internal<T>): FormState<T> {
    const fields: Record<string, FieldState<unknown>> = {}

    for (const key of new Set([
      ...allPaths(source.values),
      ...allPaths(source.baseline),
      ...Object.keys(source.fields),
    ])) {
      fields[key] = field(source, key)
    }

    return {
      values: source.values as Snapshot<T>,
      fields,
      issues: source.formIssues,
      error: primary(source.formIssues),
      isDirty: !equal(source.values, source.baseline),
      isValid:
        source.status === 'valid' &&
        !source.formIssues.length &&
        Object.values(source.fields).every((item) => !item.issues.length),
      status: source.status,
      validationError: source.validationError,
      isSubmitting: source.isSubmitting,
      submitCount: source.submitCount,
    }
  }

  const form: Form<T> = {
    values,
    getSnapshot: () => getState(snapshot(state) as unknown as Internal<T>),
    useSnapshot: () => getState(useSnapshot(state) as unknown as Internal<T>),
    useField(path) {
      const current = useSnapshot(state) as unknown as Internal<T>

      return {
        ...(field(current, path) as FieldState<
          Snapshot<FieldValue<T, typeof path>>
        >),
        setValue: (value) => write(values, path, value),
        touch: () => form.touch(path),
        onBlur: () => form.blur(path),
      }
    },
    touch(path) {
      meta(state, path).touched = true
    },
    touchAll() {
      for (const path of leaves(values)) {
        meta(state, path).touched = true
      }
    },
    blur(path) {
      const item = meta(state, path)

      item.touched = true
      if (
        (item.checked
          ? (options.revalidateOn ?? 'change')
          : (options.validateOn ?? 'blur')) === 'blur'
      ) {
        void validation.run(path).catch(() => {})
      }
    },
    validate: () => validation.run(),
    validateField: (path) => validation.run(path),
    setError(path, issue, source = 'manual') {
      const item = meta(state, path)

      item.issues = [
        ...item.issues.filter((i) => i.source !== source),
        { ...issue, source },
      ]
    },
    setFormError(issue, source = 'manual') {
      state.formIssues = [
        ...state.formIssues.filter((i) => i.source !== source),
        { ...issue, source },
      ]
    },
    clearErrors(source, path) {
      const clear = (issues: FormIssue[]) =>
        source ? issues.filter((i) => i.source !== source) : []

      if (path) {
        meta(state, path).issues = clear(meta(state, path).issues)
      } else {
        state.formIssues = clear(state.formIssues)
        for (const item of Object.values(state.fields)) {
          item.issues = clear(item.issues)
        }
      }
    },
    reset(next) {
      const target = clone(next ?? state.baseline)

      if (next) {
        state.baseline = clone(next)
      }

      resetting = true
      try {
        for (const key of Object.keys(values)) {
          delete (values as Record<string, unknown>)[key]
        }

        Object.assign(values, target)
      } finally {
        resetting = false
      }

      previous = snapshot(values)
      previousObjects = objectReferences(values)
      revision++
      validation.invalidate(true)
      submission.invalidate()
      state.fields = {}
      state.formIssues = []
      state.status = 'unchecked'
      state.validationError = null
      state.isSubmitting = false
      state.submitCount = 0
    },
    commitBaseline() {
      state.baseline = clone(snapshot(values)) as T
    },
    handleSubmit: submission.handleSubmit,
  }

  registerFormState(form, state)
  return form
}
