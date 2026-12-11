import { field } from '@ui-sdk/core/field'
import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
import styles from './controls.module.css'

const FieldParts = createParts(field, {
  root: 'div',
  label: 'label',
  description: 'p',
  error: 'div',
  control: 'input',
})

/** A form field with a label, optional description, and validation feedback. */
export type FieldProps = Omit<
  ComponentProps<typeof FieldParts.Root>,
  'children' | 'className'
> & {
  /** Visible label connected to the field's control. */
  label: ReactNode
  /** Optional instructions associated with the control. */
  description?: ReactNode
  /** Replaces the validation message when the field is invalid. */
  error?: ReactNode
  /** Form-aware control, such as an Onyxia input or select. */
  children: ReactElement
  /** Additional class on the field. */
  className?: string
}

/** Adds a label, description, and validation feedback to a form control. */
export function Field({
  label,
  description,
  error,
  children,
  className,
  ...props
}: FieldProps) {
  return (
    <FieldParts.Root {...props} className={cx(styles.field, className)}>
      <FieldParts.Label>{label}</FieldParts.Label>
      <FieldParts.Control render={children} />
      {description != null && (
        <FieldParts.Description className={styles.help}>
          {description}
        </FieldParts.Description>
      )}
      <FieldParts.Error
        className={styles.error}
        match={props.invalid && !props.disabled ? true : undefined}
      >
        {error}
      </FieldParts.Error>
    </FieldParts.Root>
  )
}
