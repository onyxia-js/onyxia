import { useSnapshot } from 'valtio/react'
import { proxy, type Snapshot, snapshot, subscribe } from 'valtio/vanilla'

/** Values supported by the form controller. */
export type FormValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | FormValue[]
  | { [key: string]: FormValue }

/** A field path using dot-separated object keys and array indexes. */
export type FieldPath<T> = T extends readonly (infer U)[]
  ? `${number}` | `${number}.${FieldPath<U>}`
  : T extends object
    ? {
        [K in Extract<keyof T, string>]:
          | K
          | (FieldPath<T[K]> extends infer P extends string
              ? `${K}.${P}`
              : never)
      }[Extract<keyof T, string>]
    : never

/** The value at a field path. */
export type FieldValue<T, P extends string> = P extends `${infer H}.${infer R}`
  ? FieldValue<
      H extends keyof T ? T[H] : T extends readonly (infer U)[] ? U : never,
      R
    >
  : P extends keyof T
    ? T[P]
    : T extends readonly (infer U)[]
      ? U
      : never

/** Origin of an issue. */
export type IssueSource = 'validation' | 'server' | 'manual'
/** A semantic validation or submission issue. */
export type FormIssue = { code: string; message?: string; source: IssueSource }
/** Input for an issue. */
export type FormIssueInput = { code: string; message?: string }
/** Issues returned by a validator, keyed by field path. */
export type FormValidation<T> = Partial<
  Record<FieldPath<T>, FormIssueInput | null>
> & { $form?: FormIssueInput | null }

/** Validation scheduling. */
export type ValidationTrigger = 'blur' | 'change' | 'submit'
/** Options for a form controller. */
export type CreateFormOptions<T extends object> = {
  /** Initial values and dirty baseline. */
  initialValues: T
  /** Validate after this event. Defaults to blur. */
  validateOn?: ValidationTrigger
  /** Validate after this event once a field has been checked. Defaults to change. */
  revalidateOn?: ValidationTrigger
  /** Validate an immutable snapshot. */
  validate?: (
    values: Snapshot<T>,
  ) => FormValidation<T> | Promise<FormValidation<T>>
}

/** Validation state for the current draft. */
export type ValidationStatus = 'unchecked' | 'validating' | 'valid' | 'invalid'
/** State for a field. */
export type FieldState<V> = {
  value: V
  dirty: boolean
  touched: boolean
  issues: readonly FormIssue[]
  error: FormIssue | null
}

/** Form snapshot and submission state. */
export type FormState<T extends object> = {
  values: Snapshot<T>
  fields: Record<string, FieldState<unknown>>
  issues: readonly FormIssue[]
  error: FormIssue | null
  isDirty: boolean
  isValid: boolean
  status: ValidationStatus
  validationError: unknown
  isSubmitting: boolean
  submitCount: number
}

/** Actions tied to one submission attempt. */
export type SubmissionAttempt<T extends object> = {
  /** Set a server issue if the field still has its submitted value. */
  setError<P extends FieldPath<T>>(path: P, issue: FormIssueInput): void
  /** Set a server issue if the draft still matches the submitted values. */
  setFormError(issue: FormIssueInput): void
}

/** A field snapshot with editing and blur actions. */
export type FieldBinding<V> = FieldState<Snapshot<V>> & {
  /** Assign the field value. */
  setValue(value: V): void
  /** Mark the field touched. */
  touch(): void
  /** Mark touched and apply the blur validation trigger. */
  onBlur(): void
}

/** Headless form controller. */
export type Form<T extends object> = {
  /** Mutable draft. */
  values: T
  /** Read a point-in-time snapshot. */
  getSnapshot(): FormState<T>
  /** Subscribe to form state from React. */
  useSnapshot(): FormState<T>
  /** Subscribe to one field from React. */
  useField<P extends FieldPath<T>>(path: P): FieldBinding<FieldValue<T, P>>
  /** Mark a field touched without validating. */
  touch<P extends FieldPath<T>>(path: P): void
  /** Mark all current fields touched without validating. */
  touchAll(): void
  /** Mark a field touched and apply the blur trigger. */
  blur<P extends FieldPath<T>>(path: P): void
  /** Validate the current draft. */
  validate(): Promise<boolean>
  /** Validate one field. */
  validateField<P extends FieldPath<T>>(path: P): Promise<boolean>
  /** Set a manual or server field issue. */
  setError<P extends FieldPath<T>>(
    path: P,
    issue: FormIssueInput,
    source?: 'manual' | 'server',
  ): void
  /** Set a manual or server form issue. */
  setFormError(issue: FormIssueInput, source?: 'manual' | 'server'): void
  /** Clear issues by source, optionally at a field. */
  clearErrors(source?: IssueSource, path?: FieldPath<T>): void
  /** Restore the baseline, or replace it with new values. */
  reset(values?: T): void
  /** Use current values as the dirty baseline. */
  commitBaseline(): void
  /** Create a submission action. Duplicate calls while pending are ignored. */
  handleSubmit(
    callback: (
      values: Snapshot<T>,
      attempt: SubmissionAttempt<T>,
    ) => void | Promise<void>,
  ): () => Promise<void>
}

type Meta = { touched: boolean; checked: boolean; issues: FormIssue[] }
type Internal<T extends object> = {
  values: T
  baseline: T
  fields: Record<string, Meta>
  formIssues: FormIssue[]
  status: ValidationStatus
  validationError: unknown
  isSubmitting: boolean
  submitCount: number
}

const formStates = new WeakMap<object, object>()

const forbidden = new Set(['__proto__', 'prototype', 'constructor', '$form'])
function parts(path: string): string[] {
  const keys = path.split('.')

  if (keys.some((key) => !key || forbidden.has(key))) {
    throw new Error(`Invalid field path: ${path}`)
  }

  return keys
}

function read(value: unknown, path: string): unknown {
  let current = value

  for (const key of parts(path)) {
    if (
      current === null ||
      typeof current !== 'object' ||
      !Object.hasOwn(current, key)
    ) {
      return undefined
    }

    current = (current as Record<string, unknown>)[key]
  }

  return current
}

function write(value: object, path: string, next: unknown) {
  const keys = parts(path)
  const key = keys.pop()

  if (key === undefined) {
    throw new Error(`Invalid field path: ${path}`)
  }

  let current: unknown = value

  for (const segment of keys) {
    if (
      current === null ||
      typeof current !== 'object' ||
      !Object.hasOwn(current, segment)
    ) {
      throw new Error(`Missing parent for ${path}`)
    }

    current = (current as Record<string, unknown>)[segment]
  }

  if (current === null || typeof current !== 'object') {
    throw new Error(`Missing parent for ${path}`)
  }

  ;(current as Record<string, unknown>)[key] = clone(next)
}

function clone<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(clone) as T
  }

  if (value && typeof value === 'object') {
    if (
      Object.getPrototypeOf(value) !== Object.prototype &&
      Object.getPrototypeOf(value) !== null
    ) {
      throw new Error('Form values must contain plain objects and arrays')
    }

    const result: Record<string, unknown> = {}

    for (const [key, child] of Object.entries(value)) {
      if (!key || key.includes('.') || forbidden.has(key)) {
        throw new Error(`Invalid form key: ${key}`)
      }

      result[key] = clone(child)
    }

    return result as T
  }

  if (
    !['string', 'number', 'boolean', 'undefined'].includes(typeof value) &&
    value !== null
  ) {
    throw new Error('Unsupported form value')
  }

  return value
}

function equal(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true
  }

  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return false
  }

  const ak = Object.keys(a),
    bk = Object.keys(b)

  return (
    ak.length === bk.length &&
    ak.every(
      (key) =>
        Object.hasOwn(b, key) &&
        equal(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key],
        ),
    )
  )
}

function leaves(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object') {
    return prefix ? [prefix] : []
  }

  return Object.entries(value).flatMap(([key, child]) =>
    leaves(child, prefix ? `${prefix}.${key}` : key),
  )
}

function allPaths(value: unknown, prefix = ''): string[] {
  const children =
    value && typeof value === 'object'
      ? Object.entries(value).flatMap(([key, child]) =>
          allPaths(child, prefix ? `${prefix}.${key}` : key),
        )
      : []

  return prefix ? [prefix, ...children] : children
}

function changed(a: unknown, b: unknown, prefix = ''): string[] {
  if (equal(a, b)) {
    return []
  }

  if (
    !a ||
    !b ||
    typeof a !== 'object' ||
    typeof b !== 'object' ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return [prefix]
  }

  if (
    Array.isArray(a) &&
    Array.isArray(b) &&
    (a.length !== b.length ||
      a.some(
        (item, i) =>
          typeof item === 'object' &&
          item !== null &&
          b.some((other, j) => i !== j && equal(item, other)),
      ))
  ) {
    return [prefix]
  }

  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) =>
    changed(
      (a as Record<string, unknown>)[key],
      (b as Record<string, unknown>)[key],
      prefix ? `${prefix}.${key}` : key,
    ),
  )
}

function overlaps(a: string, b: string) {
  return !a || !b || a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`)
}

function objectReferences(
  value: unknown,
  path = '',
  result = new Map<string, object>(),
) {
  if (value && typeof value === 'object') {
    result.set(path, value)
    for (const [key, child] of Object.entries(value)) {
      objectReferences(child, path ? `${path}.${key}` : key, result)
    }
  }

  return result
}

function primary(issues: readonly FormIssue[]) {
  return (
    issues.find((i) => i.source === 'manual') ??
    issues.find((i) => i.source === 'server') ??
    issues[0] ??
    null
  )
}

function meta<T extends object>(state: Internal<T>, path: string): Meta {
  parts(path)
  if (!Object.hasOwn(state.fields, path)) {
    state.fields[path] = { touched: false, checked: false, issues: [] }
  }

  return state.fields[path]
}

function field<T extends object>(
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
  let revision = 0,
    validationId = 0,
    attemptId = 0,
    scheduleId = 0

  const lastChanged = new Map<string, number>()
  const pendingValidations = new Map<number, string | undefined>()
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

      validationId++
      pendingValidations.clear()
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
        const scheduled = ++scheduleId

        queueMicrotask(() => {
          if (scheduled === scheduleId) {
            void validate().catch(() => {})
          }
        })
      }
    },
    true,
  )

  async function runValidation(path?: string): Promise<boolean> {
    ++scheduleId

    const id = ++validationId,
      atRevision = revision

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

      if (!pendingValidations.has(id) || atRevision !== revision) {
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
      if (pendingValidations.delete(id) && atRevision === revision) {
        state.status = pendingValidations.size ? 'validating' : 'unchecked'
        state.validationError = error
      }

      throw error
    }
  }

  function validate() {
    return runValidation()
  }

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
        void runValidation(path).catch(() => {})
      }
    },
    validate,
    validateField: (path) => runValidation(path),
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
      validationId++
      pendingValidations.clear()
      attemptId++
      scheduleId++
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
    handleSubmit(callback) {
      return async () => {
        if (state.isSubmitting) {
          return
        }

        const id = ++attemptId,
          atRevision = revision

        state.isSubmitting = true
        state.submitCount++
        form.touchAll()
        try {
          if (
            !(await validate()) ||
            id !== attemptId ||
            atRevision !== revision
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
                form.setError(path, issue, 'server')
              }
            },
            setFormError(issue) {
              if (id === attemptId && atRevision === revision) {
                form.setFormError(issue, 'server')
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
    },
  }

  formStates.set(form, state)
  return form
}

/** Storage operations used by draft persistence. */
export type FormDraftStorage = {
  /** Read a stored draft. */
  getItem(key: string): string | null | Promise<string | null>
  /** Write a stored draft. */
  setItem(key: string, value: string): void | Promise<void>
  /** Remove a stored draft. */
  removeItem(key: string): void | Promise<void>
}

/** Options for persisting selected fields. */
export type PersistFormDraftOptions<T extends object> = {
  /** A key scoped to the application, user, and schema version. */
  key: string
  /** Storage supplied by the application. */
  storage: FormDraftStorage
  /** Top-level fields eligible for persistence. */
  fields: readonly Extract<keyof T, string>[]
  /** Maximum age in milliseconds. */
  maxAgeMs?: number
  /** Decode and validate stored values before they are restored. */
  decode(value: unknown): Partial<T>
  /** Receive storage and decoding errors. */
  onError?(error: unknown): void
}

/** A draft persistence subscription. */
export type FormDraftPersistence = {
  /** Resolves when the initial restore finishes. */
  ready: Promise<void>
  /** Remove the persisted draft after pending writes. */
  clear(): Promise<void>
  /** Stop observing changes and prevent a pending restore. */
  dispose(): void
}

/** Persist an allowlist of dirty fields using an application-supplied store. */
export function persistFormDraft<T extends object>(
  form: Form<T>,
  options: PersistFormDraftOptions<T>,
): FormDraftPersistence {
  let disposed = false
  let restoring = true
  let restoreCancelled = false
  let applyingRestore = false
  let queue = Promise.resolve()
  const changedFields = new Set<string>()
  const initial = form.getSnapshot().values
  const initialState = form.getSnapshot()
  let lastObserved = initialState

  for (const key of options.fields) {
    if (
      Object.entries(initialState.fields).some(
        ([path, field]) =>
          overlaps(key, path) && (field.dirty || field.touched),
      )
    ) {
      changedFields.add(key)
    }
  }

  const report = (error: unknown) => {
    options.onError?.(error)
  }

  const enqueue = (action: () => void | Promise<void>) => {
    queue = queue.then(action).catch(report)
    return queue
  }

  function save() {
    const current = form.getSnapshot()
    const values: Record<string, unknown> = {}

    for (const key of options.fields) {
      if (
        current.fields[key]?.dirty ||
        Object.entries(current.fields).some(
          ([path, field]) => path.startsWith(`${key}.`) && field.dirty,
        )
      ) {
        values[key] = clone((current.values as Record<string, unknown>)[key])
      }
    }

    if (!Object.keys(values).length) {
      return enqueue(() => options.storage.removeItem(options.key))
    }

    const payload = JSON.stringify({ version: 1, savedAt: Date.now(), values })

    return enqueue(() => options.storage.setItem(options.key, payload))
  }

  const unsubscribe = subscribe(
    formStates.get(form) ?? form.values,
    () => {
      if (disposed || applyingRestore) {
        return
      }

      const current = form.getSnapshot()
      const changedDraft = options.fields.some(
        (key) =>
          !equal(
            (current.values as Record<string, unknown>)[key],
            (lastObserved.values as Record<string, unknown>)[key],
          ) || current.fields[key]?.dirty !== lastObserved.fields[key]?.dirty,
      )

      lastObserved = current
      if (restoring) {
        for (const key of options.fields) {
          if (
            !equal(
              (initial as Record<string, unknown>)[key],
              (snapshot(form.values) as Record<string, unknown>)[key],
            ) ||
            Object.entries(current.fields).some(
              ([path, field]) => overlaps(key, path) && field.touched,
            )
          ) {
            changedFields.add(key)
          }
        }
      } else if (changedDraft) {
        void save()
      }
    },
    true,
  )

  const ready = (async () => {
    try {
      const stored = await options.storage.getItem(options.key)

      if (disposed || restoreCancelled || stored === null) {
        return
      }

      const record: unknown = JSON.parse(stored)

      if (
        !record ||
        typeof record !== 'object' ||
        !('version' in record) ||
        record.version !== 1 ||
        !('savedAt' in record) ||
        typeof record.savedAt !== 'number' ||
        !Number.isFinite(record.savedAt) ||
        !('values' in record)
      ) {
        throw new Error('Invalid stored form draft')
      }

      if (
        options.maxAgeMs !== undefined &&
        Date.now() - record.savedAt > options.maxAgeMs
      ) {
        await enqueue(() => options.storage.removeItem(options.key))
        return
      }

      const decoded = options.decode(record.values)

      applyingRestore = true
      for (const key of options.fields) {
        if (
          !disposed &&
          !changedFields.has(key) &&
          Object.hasOwn(decoded, key)
        ) {
          ;(form.values as Record<string, unknown>)[key] = clone(decoded[key])
        }
      }
    } catch (error) {
      report(error)
    } finally {
      applyingRestore = false
      lastObserved = form.getSnapshot()
      restoring = false
      if (!disposed && !restoreCancelled && changedFields.size) {
        void save()
      }
    }
  })()

  return {
    ready,
    clear: () => {
      restoreCancelled = true
      restoring = false
      return enqueue(() => options.storage.removeItem(options.key))
    },
    dispose() {
      disposed = true
      unsubscribe()
    },
  }
}
