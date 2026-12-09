import { Checkbox } from 'one/ui'
import { type ComponentProps, type ReactNode, useId } from 'react'
import { cx } from '../cx/index.js'
import styles from './controls.module.css'

/** A themed checkbox with a label and optional supporting text. */
export type CheckboxInputProps = Omit<
  ComponentProps<typeof Checkbox.Root>,
  'children' | 'className' | 'label' | 'render' | 'skin'
> & {
  /** Visible name of the checkbox. */
  label: ReactNode
  /** Secondary text announced as a description. */
  description?: ReactNode
  /** Extra CSS class for the option row. */
  className?: string
  /** Draws a custom mark for checked and mixed states. */
  renderIndicator?: (state: { indeterminate: boolean }) => ReactNode
}

/**
 * A pressable option row with One's checkbox and form behavior.
 *
 * @featured
 */
export function CheckboxInput({
  label,
  description,
  className,
  renderIndicator,
  ...props
}: CheckboxInputProps) {
  const id = useId()
  const indeterminate = props.indeterminate ?? false

  return (
    <Checkbox.Root
      {...props}
      aria-labelledby={
        props['aria-labelledby'] ??
        (props['aria-label'] ? undefined : `${id}-label`)
      }
      aria-describedby={
        [props['aria-describedby'], description != null && `${id}-description`]
          .filter(Boolean)
          .join(' ') || undefined
      }
      className={cx(styles.choiceRow, className)}
    >
      <span className={styles.checkboxBox} aria-hidden>
        <Checkbox.Indicator>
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
        </Checkbox.Indicator>
      </span>
      <span className={styles.choiceCopy}>
        <span id={`${id}-label`}>{label}</span>
        {description != null && (
          <span className={styles.help} id={`${id}-description`}>
            {description}
          </span>
        )}
      </span>
    </Checkbox.Root>
  )
}
