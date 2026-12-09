import styles from './controls.module.css'
import { DateField } from 'one/ui'
import { type ComponentProps, type ReactNode, useId } from 'react'
import { partClass, describedBy, FieldFrame } from './editors'

/** A local date/time value, bounds and form integration from One.DateField. */
export type DateInputProps = Omit<
  ComponentProps<typeof DateField>,
  'type' | 'skin' | 'render'
> & {
  /** Visible field label. */
  label?: string
  /** Additional instructions associated with the field. */
  description?: ReactNode
  /** Visible error associated with the field. */
  error?: ReactNode
}

function DateControl({
  type,
  id,
  label,
  description,
  error,
  disabled,
  className,
  ...props
}: DateInputProps & {
  type: NonNullable<ComponentProps<typeof DateField>['type']>
}) {
  const generated = useId()
  const controlId = id ?? generated

  return (
    <FieldFrame
      id={controlId}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
    >
      <DateField
        {...props}
        id={controlId}
        type={type}
        disabled={disabled}
        className={partClass(
          `${styles['ox-control-box']} ${styles['ox-control-date']}`,
          className,
        )}
        aria-invalid={error != null || props['aria-invalid']}
        aria-label={
          props['aria-label'] ?? (props['aria-labelledby'] ? undefined : label)
        }
        aria-describedby={describedBy(
          controlId,
          description,
          error,
          props['aria-describedby'],
        )}
      />
    </FieldFrame>
  )
}

/** A date field with a shared frame and One's platform date editor. */
export function DateInput(props: DateInputProps) {
  return <DateControl {...props} type="date" />
}

/** A time field with a shared frame and One's platform time editor. */
export function TimeInput(props: DateInputProps) {
  return <DateControl {...props} type="time" />
}

/** A local date-and-time field with a shared frame and One's platform editor. */
export function DateTimeInput(props: DateInputProps) {
  return <DateControl {...props} type="datetime-local" />
}
