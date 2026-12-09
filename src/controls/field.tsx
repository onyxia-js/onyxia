import { Field as OneField } from 'one/ui'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../cx/index.js'
import styles from './controls.module.css'

/** Standard One form field configuration with themed labeling and feedback. */
export type FieldProps = Omit<
  ComponentProps<typeof OneField.Root>,
  'children' | 'className' | 'label' | 'render' | 'skin'
> & {
  /** Visible label connected to the field's control. */
  label: ReactNode
  /** Optional instructions associated with the control. */
  description?: ReactNode
  /** Replaces the validation message when the field is invalid. */
  error?: ReactNode
  /** Form-aware control, such as One Input or Onyxia DateInput. */
  children: ReactNode
  /** Additional CSS class on the field. */
  className?: string
}

/** Adds themed labeling and validation feedback to a One form control. */
export function Field({
  label,
  description,
  error,
  children,
  className,
  ...props
}: FieldProps) {
  return (
    <OneField.Root {...props} className={cx(styles.field, className)}>
      <OneField.Label>{label}</OneField.Label>
      {children}
      {description != null && (
        <OneField.Description className={styles.help}>
          {description}
        </OneField.Description>
      )}
      <OneField.Error
        className={styles.error}
        match={props.invalid && !props.disabled ? true : undefined}
      >
        {error}
      </OneField.Error>
    </OneField.Root>
  )
}
