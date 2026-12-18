import { type ReactNode, useState } from 'react'
import { TextInput } from 'onyxia/controls/editors.js'

/** Editable decimal value and commit rules. */
export type CoordinateFieldOptions = {
  /** Inclusive lower bound. */
  min?: number
  /** Inclusive upper bound. */
  max?: number
  /** Committed number. */
  value: number
  /** Prevents edits. */
  disabled?: boolean
  /** Receives valid input on blur or Enter. */
  commit: (value: number) => void
}

/** Keeps partial numeric input editable until commit. Escape restores the committed value. */
export function useCoordinateField({ min, max, value, disabled, commit }: CoordinateFieldOptions) {
  const [draft, setDraft] = useState<string>()
  const parsed = draft?.trim() ? Number(draft) : NaN
  const invalid =
    draft !== undefined &&
    (!Number.isFinite(parsed) ||
      (min !== undefined && parsed < min) ||
      (max !== undefined && parsed > max))

  function cancel() {
    setDraft(undefined)
  }

  function save() {
    if (draft !== undefined && !invalid && !disabled) {
      cancel()
      commit(parsed)
    }
  }

  function edit(text: string) {
    if (!disabled) {
      setDraft(text)
    }
  }

  function onKeyDown(event: { key: string; preventDefault(): void }) {
    if (event.key === 'Enter') {
      event.preventDefault()
      save()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      cancel()
    }
  }

  const error = invalid
    ? min !== undefined && max !== undefined
      ? 'Enter a value from ' + min + ' to ' + max + '.'
      : 'Enter a number.'
    : undefined

  const text = draft ?? String(value)

  return {
    text,
    error,
    edit,
    save,
    cancel,
    inputProps: {
      type: 'text' as const,
      inputMode: 'decimal' as const,
      disabled,
      value: text,
      onChange: (event: { currentTarget: { value: string } }) => edit(event.currentTarget.value),
      'aria-invalid': invalid,
      onBlur: save,
      onKeyDown,
    },
  }
}

export function CoordinateField({
  className,
  label,
  ...options
}: CoordinateFieldOptions & { className?: string; label: ReactNode }) {
  const field = useCoordinateField(options)

  return (
    <TextInput
      {...field.inputProps}
      label={label}
      className={className}
      error={field.error}
      onValueChange={field.edit}
    />
  )
}
