import { dateInput, type DateInputState } from '@ui-sdk/core/date-input'
import { timeInput, type TimeInputState } from '@ui-sdk/core/time-input'
import type { ComponentProps, ReactNode } from 'react'
import { useId } from 'react'
import type { JSX } from 'one/jsx'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
import styles from './controls.module.css'

const DateParts = createParts(dateInput, {
  root: 'div',
  segment: 'input',
  'hidden-input': 'input',
})

const TimeParts = createParts(timeInput, {
  root: 'div',
  segment: 'input',
  'hidden-input': 'input',
})

type SegmentedInputProps = Omit<
  ComponentProps<typeof DateParts.Root>,
  | 'value'
  | 'defaultValue'
  | 'min'
  | 'max'
  | 'onValueChange'
  | 'granularity'
  | 'children'
  | 'className'
> & {
  id?: string
  value?: Date | null
  defaultValue?: Date | null
  min?: Date
  max?: Date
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

function renderDateSegments(state: DateInputState) {
  return (
    <>
      {state.segments.map((segment) => (
        <DateParts.Segment
          key={segment.key}
          segment={segment}
          className={styles.dateSegment}
          render={(attributes) => {
            const { value, ...rest } = attributes as Record<string, unknown>

            return segment.editable ? (
              <input
                {...(rest as JSX.IntrinsicElements['input'])}
                defaultValue={String(value ?? '')}
                className={styles.dateSegment}
              />
            ) : (
              <span
                {...(rest as JSX.IntrinsicElements['span'])}
                className={styles.dateLiteral}
              >
                {segment.text}
              </span>
            )
          }}
        />
      ))}
      <DateParts.HiddenInput className={styles.visuallyHidden} />
    </>
  )
}

function renderTimeSegments(state: TimeInputState) {
  return (
    <>
      {state.segments.map((segment) => (
        <TimeParts.Segment
          key={segment.key}
          segment={segment}
          className={styles.dateSegment}
          render={(attributes) => {
            const { value, ...rest } = attributes as Record<string, unknown>

            return segment.editable ? (
              <input
                {...(rest as JSX.IntrinsicElements['input'])}
                defaultValue={String(value ?? '')}
                className={styles.dateSegment}
              />
            ) : (
              <span
                {...(rest as JSX.IntrinsicElements['span'])}
                className={styles.dateLiteral}
              >
                {segment.text}
              </span>
            )
          }}
        />
      ))}
      <TimeParts.HiddenInput className={styles.visuallyHidden} />
    </>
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
  const format =
    kind === 'date'
      ? toDateValue
      : kind === 'time'
        ? toTimeValue
        : toDateTimeValue

  const inputProps = {
    ...props,
    id,
    className: cx(styles.box, styles.date, className),
    value: value === undefined ? undefined : format(value),
    defaultValue: defaultValue === undefined ? undefined : format(defaultValue),
    min: format(min) ?? undefined,
    max: format(max) ?? undefined,
    'aria-label': props['aria-label'],
    'aria-labelledby':
      props['aria-labelledby'] ?? (label ? `${id}-label` : undefined),
    'aria-describedby': describedBy(id, description, error),
    'aria-invalid': error != null || undefined,
    onValueChange: (next: string | null) =>
      onValueChange?.(fromValue(next, kind)),
  }

  return (
    <div className={styles.field} data-disabled={props.disabled || undefined}>
      {label && (
        <span id={`${id}-label`} className={styles.fieldLabel}>
          {label}
        </span>
      )}
      {kind === 'time' ? (
        <TimeParts.Root {...inputProps}>{renderTimeSegments}</TimeParts.Root>
      ) : (
        <DateParts.Root
          {...inputProps}
          granularity={kind === 'datetime' ? 'minute' : 'day'}
        >
          {renderDateSegments}
        </DateParts.Root>
      )}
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
