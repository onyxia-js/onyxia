import { Rounded } from 'onyxia/polish/corners.js'
import type { JSX } from 'one/jsx'
import type { ReactNode } from 'react'
import { useEffect, useId, useRef } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'

/** A themed checkbox with a label and optional supporting text. */
export type CheckboxInputProps = Omit<
  JSX.IntrinsicElements['input'],
  'type' | 'className' | 'children' | 'onChange' | 'readOnly'
> & {
  /** Visible name of the checkbox. */
  label: ReactNode
  /** Secondary text announced as a description. */
  description?: ReactNode
  /** Extra CSS class for the option row. */
  className?: string
  /** Keeps the value focusable and submitted, but prevents changes. */
  readOnly?: boolean
  /** Shows a partly checked state. */
  indeterminate?: boolean
  /** Receives changes made by the user. */
  onChange?: JSX.IntrinsicElements['input']['onChange']
  /** Draws a custom mark for checked and mixed states. */
  renderIndicator?: (state: { indeterminate: boolean }) => ReactNode
}

/**
 * A pressable option row with an Onyxia drawn mark and native form behavior.
 *
 * @featured
 */
export function CheckboxInput({
  label,
  description,
  className,
  renderIndicator,
  indeterminate = false,
  readOnly = false,
  onChange,
  onClick,
  ...props
}: CheckboxInputProps) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (input.current) {
      input.current.indeterminate = indeterminate
    }
  }, [indeterminate])

  return (
    <Rounded.label
      className={cx(styles.choiceRow, className)}
      data-disabled={props.disabled || undefined}
    >
      <input
        {...props}
        ref={input}
        id={props.id ?? id}
        type="checkbox"
        className={styles.visuallyHidden}
        aria-labelledby={
          props['aria-labelledby'] ?? (props['aria-label'] ? undefined : `${id}-label`)
        }
        aria-describedby={
          [props['aria-describedby'], description != null && `${id}-description`]
            .filter(Boolean)
            .join(' ') || undefined
        }
        aria-readonly={readOnly || undefined}
        onClick={(event) => {
          if (readOnly) {
            event.preventDefault()
          }

          onClick?.(event)
        }}
        onChange={(event) => {
          if (!readOnly) {
            onChange?.(event)
          }
        }}
      />
      <Rounded.span cornerRadius={4} className={styles.checkboxBox} aria-hidden>
        {renderIndicator ? (
          renderIndicator({ indeterminate })
        ) : (
          <svg
            aria-hidden
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={indeterminate ? 'M5 12h14' : 'm5 12 4 4L19 6'} />
          </svg>
        )}
      </Rounded.span>
      <span className={styles.choiceCopy}>
        <span id={`${id}-label`}>{label}</span>
        {description != null && (
          <span className={styles.help} id={`${id}-description`}>
            {description}
          </span>
        )}
      </span>
    </Rounded.label>
  )
}
