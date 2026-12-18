import { type ReactNode, useState } from 'react'
import { TextInput } from 'onyxia/controls/editors.js'

export function CoordinateField({
  min,
  max,
  className,
  label,
  value,
  disabled,
  commit,
}: {
  min?: number
  max?: number
  className?: string
  label: ReactNode
  value: number
  disabled?: boolean
  commit: (value: number) => void
}) {
  const [draft, setDraft] = useState<string>()
  const parsed = draft?.trim() ? Number(draft) : NaN
  const invalid =
    draft !== undefined &&
    (!Number.isFinite(parsed) ||
      (min !== undefined && parsed < min) ||
      (max !== undefined && parsed > max))

  function save() {
    if (draft !== undefined && !invalid && !disabled) {
      setDraft(undefined)
      commit(parsed)
    }
  }

  return (
    <TextInput
      label={label}
      type="text"
      inputMode="decimal"
      className={className}
      disabled={disabled}
      value={draft ?? String(value)}
      error={
        invalid
          ? min !== undefined && max !== undefined
            ? `Enter a value from ${min} to ${max}.`
            : 'Enter a number.'
          : undefined
      }
      onValueChange={setDraft}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          save()
        } else if (event.key === 'Escape') {
          event.preventDefault()
          setDraft(undefined)
        }
      }}
    />
  )
}
