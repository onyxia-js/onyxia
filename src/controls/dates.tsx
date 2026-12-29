import { Rounded } from 'onyxia/polish/corners.js'
import { useFormReset } from 'onyxia/controls/form-reset.js'
import * as One from 'one'
import { type ReactNode, useId, useRef, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'

type SegmentedInputProps = {
  /** Field name used in form submission. */
  name?: string
  /** ID of the associated form. */
  form?: string
  /** Locale for display formatting. */
  locale?: string
  /** Prevents user interaction. */
  disabled?: boolean
  /** Marks the control as required. */
  required?: boolean
  /** Prevents changes while displaying the value. */
  readOnly?: boolean
  /** Stable element identifier. */
  id?: string
  /** Controlled value. */
  value?: Date | null
  /** Initial value when uncontrolled. */
  defaultValue?: Date | null
  /** Lower bound. */
  min?: Date
  /** Upper bound. */
  max?: Date
  /** Receives the next value. */
  onValueChange?: (value: Date | null) => void
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  /** Visible field label. */
  label?: string
  /** Additional instructions associated with the field. */
  description?: ReactNode
  /** Visible error associated with the field. */
  error?: ReactNode
  /** Extra class on the segmented control. */
  className?: string
}

/** A local date or time value, bounds, and form integration. */
export type DateInputProps = SegmentedInputProps

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function toDateValue(value: Date | null | undefined) {
  if (!value || Number.isNaN(value.getTime())) {
    return null
  }

  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
}

function toTimeValue(value: Date | null | undefined) {
  if (!value || Number.isNaN(value.getTime())) {
    return null
  }

  return `${pad(value.getHours())}:${pad(value.getMinutes())}`
}

function toDateTimeValue(value: Date | null | undefined) {
  const date = toDateValue(value)
  const time = toTimeValue(value)

  return date && time ? `${date}T${time}` : null
}

function fromValue(value: string | null, kind: 'date' | 'time' | 'datetime') {
  if (value == null) {
    return null
  }

  if (kind === 'time') {
    const [hours, minutes] = value.split(':').map(Number)
    const result = new Date()

    result.setHours(hours, minutes, 0, 0)
    return result
  }

  const [date, time = '00:00'] = value.split('T')
  const [year, month, day] = date.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)

  return new Date(year, month - 1, day, hours, minutes)
}

function describedBy(id: string, description: ReactNode, error: ReactNode) {
  return (
    [description != null && `${id}-description`, error != null && `${id}-error`]
      .filter(Boolean)
      .join(' ') || undefined
  )
}

function DateControl({
  kind,
  label,
  description,
  error,
  className,
  id: givenId,
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  ...props
}: SegmentedInputProps & { kind: 'date' | 'time' | 'datetime' }) {
  const generated = useId()
  const id = givenId ?? generated
  const format = kind === 'date' ? toDateValue : kind === 'time' ? toTimeValue : toDateTimeValue

  const [inner, setInner] = useState(defaultValue)
  const current = value === undefined ? inner : value
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<{
    base: string | null
    fields: Record<string, string>
    invalid: boolean
  }>()

  useFormReset(input, () => {
    setDraft(undefined)
    if (value === undefined) {
      setInner(defaultValue)
    }
  })

  const formatter = new Intl.DateTimeFormat(props.locale, {
    ...(kind !== 'time'
      ? { year: 'numeric' as const, month: '2-digit' as const, day: '2-digit' as const }
      : {}),
    ...(kind !== 'date'
      ? { hour: '2-digit' as const, minute: '2-digit' as const, hourCycle: 'h23' as const }
      : {}),
    numberingSystem: 'latn',
    calendar: 'gregory',
  })

  const formatted = format(current)

  // Keep raw segments across parent echoes, but discard edits when the app replaces the value.
  if (draft && draft.base !== formatted) {
    setDraft(undefined)
  }

  const invalid = draft?.invalid ?? false
  const parts = formatter.formatToParts(formatted && current ? current : new Date())
  const fields = Object.fromEntries(
    parts
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, draft?.fields[part.type] ?? (formatted ? part.value : '')]),
  )

  function edit(key: string, text: string) {
    const next = { ...fields, [key]: text }

    const empty = Object.values(next).every((v) => !v)

    if (!empty && Object.entries(next).some(([k, v]) => !v || (k === 'year' && v.length !== 4))) {
      setDraft({ base: formatted, fields: next, invalid: true })
      return
    }

    const date = next.year + '-' + pad(Number(next.month)) + '-' + pad(Number(next.day))
    const time = pad(Number(next.hour)) + ':' + pad(Number(next.minute))
    const raw = kind === 'date' ? date : kind === 'time' ? time : date + 'T' + time
    const candidate = empty ? null : fromValue(raw, kind)

    if (
      candidate &&
      (format(candidate) !== raw || (min && raw < format(min)!) || (max && raw > format(max)!))
    ) {
      setDraft({ base: formatted, fields: next, invalid: true })
      return
    }

    setDraft({ base: format(candidate), fields: next, invalid: false })
    if (value === undefined) {
      setInner(candidate)
    }

    onValueChange?.(candidate)
  }

  return (
    <div className={styles.field} data-disabled={props.disabled || undefined}>
      {label && (
        <span id={`${id}-label`} className={styles.fieldLabel}>
          {label}
        </span>
      )}
      <Rounded.div
        role="group"
        id={id}
        className={cx(styles.box, styles.date, className)}
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-labelledby'] ?? (label ? id + '-label' : undefined)}
        aria-describedby={describedBy(id, description, error) ?? props['aria-describedby']}
        aria-invalid={invalid || error != null || undefined}
        onBlur={(event) => {
          if (
            !event.relatedTarget ||
            !event.currentTarget.contains(event.relatedTarget as HTMLElement)
          ) {
            if (!invalid) {
              setDraft(undefined)
            }
          }
        }}
      >
        {parts.map(({ type, value: part }, i) => {
          if (type === 'literal') {
            return (
              <span key={i} className={styles.dateLiteral}>
                {part}
              </span>
            )
          }

          const length = type === 'year' ? 4 : 2

          return (
            <Rounded.input
              cornerRadius={3}
              key={type}
              ref={type === (kind === 'time' ? 'hour' : 'year') ? input : undefined}
              className={styles.dateSegment}
              aria-label={type}
              inputMode="numeric"
              maxLength={length}
              style={{ width: length + 'ch' }}
              value={fields[type]}
              placeholder={type.slice(0, 1).repeat(length)}
              disabled={props.disabled}
              form={props.form}
              required={props.required}
              // A nonempty segment must fail form validation while the combined date is invalid.
              {...(One.platform === 'web' && invalid ? { pattern: '(?!)' } : {})}
              readOnly={props.readOnly}
              onChange={(event) => edit(type, event.currentTarget.value.replace(/[^0-9]/g, ''))}
              onKeyDown={(event) => {
                if (props.readOnly || !['ArrowUp', 'ArrowDown'].includes(event.key)) {
                  return
                }

                event.preventDefault()

                const low = type === 'hour' || type === 'minute' ? 0 : 1
                const high =
                  type === 'year'
                    ? 9999
                    : type === 'month'
                      ? 12
                      : type === 'day'
                        ? new Date(
                            Number(fields.year) || 2000,
                            Number(fields.month) || 1,
                            0,
                          ).getDate()
                        : type === 'hour'
                          ? 23
                          : 59

                const n = Number(fields[type] || part) + (event.key === 'ArrowUp' ? 1 : -1)

                edit(type, String(n < low ? high : n > high ? low : n).padStart(length, '0'))
              }}
            />
          )
        })}
        {props.name && (
          <input
            type="hidden"
            name={props.name}
            form={props.form}
            value={formatted ?? ''}
            disabled={props.disabled || invalid}
          />
        )}
      </Rounded.div>
      {description != null && (
        <span id={`${id}-description`} className={styles.help}>
          {description}
        </span>
      )}
      {error != null && (
        <span id={`${id}-error`} className={styles.error}>
          {error}
        </span>
      )}
    </div>
  )
}

/**
 * A locally formatted date field with custom, keyboard-editable segments.
 *
 * @featured
 */
export function DateInput(props: DateInputProps) {
  return <DateControl {...props} kind="date" />
}

/** A locally formatted time field with custom, keyboard-editable segments. */
export function TimeInput(props: DateInputProps) {
  return <DateControl {...props} kind="time" />
}

/** A local date-and-time field with custom, keyboard-editable segments. */
export function DateTimeInput(props: DateInputProps) {
  return <DateControl {...props} kind="datetime" />
}
