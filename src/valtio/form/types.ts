import type { Snapshot } from 'valtio/vanilla'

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
          | (FieldPath<T[K]> extends infer P extends string ? `${K}.${P}` : never)
      }[Extract<keyof T, string>]
    : never

/** The value at a field path. */
export type FieldValue<T, P extends string> = P extends `${infer H}.${infer R}`
  ? FieldValue<H extends keyof T ? T[H] : T extends readonly (infer U)[] ? U : never, R>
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
export type FormValidation<T> = Partial<Record<FieldPath<T>, FormIssueInput | null>> & {
  $form?: FormIssueInput | null
}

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
  validate?: (values: Snapshot<T>) => FormValidation<T> | Promise<FormValidation<T>>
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
    callback: (values: Snapshot<T>, attempt: SubmissionAttempt<T>) => void | Promise<void>,
  ): () => Promise<void>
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
  /** Wait for restoration and the latest scheduled write. Reject if that write failed. */
  flush(): Promise<void>
  /** Remove the persisted draft after pending writes. Reject if removal fails. */
  clear(): Promise<void>
  /** Stop observing changes and prevent a pending restore. */
  dispose(): void
}
