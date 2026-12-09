import { Radio, RadioGroup } from 'one/ui'
import { type ComponentProps, type ReactNode, useId } from 'react'
import { cx } from '../cx/index.js'
import styles from './controls.module.css'
import type { ControlOption } from './select'

/** Settings for a labeled list that allows one selected option. */
export type RadioListProps = Pick<
  ComponentProps<typeof RadioGroup>,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'disabled'
  | 'readOnly'
  | 'required'
  | 'name'
  | 'form'
> & {
  /** Visible and accessible group label. */
  label: string
  /** Choices in display order. */
  options: readonly ControlOption[]
  /** Lays options out across the available width. */
  horizontal?: boolean
  /** Draws a divider between vertical rows. */
  hasDividers?: boolean
  /** Extra CSS class on the group. */
  className?: string
  /** Replaces each option's label content. */
  renderOption?: (option: ControlOption) => ReactNode
}

/** A themed single-choice list using One's radio keyboard and form behavior. */
export function RadioList({
  label,
  options,
  horizontal,
  hasDividers,
  className,
  renderOption,
  ...group
}: RadioListProps) {
  const id = useId()

  return (
    <fieldset
      disabled={group.disabled}
      className={cx(styles.choiceGroup, className)}
    >
      <legend id={id}>{label}</legend>
      <RadioGroup
        {...group}
        aria-labelledby={id}
        className={styles.choiceList}
        data-horizontal={horizontal || undefined}
        data-dividers={(!horizontal && hasDividers) || undefined}
      >
        {options.map((option, index) => {
          const descriptionId = `${id}-description-${index}`

          return (
            <Radio.Root
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              aria-label={option.label}
              aria-describedby={option.description ? descriptionId : undefined}
              className={styles.choiceRow}
            >
              <span className={styles.radioBox} aria-hidden>
                <Radio.Indicator className={styles.radioDot} />
              </span>
              <span className={styles.choiceCopy}>
                <span>
                  {renderOption ? renderOption(option) : option.label}
                </span>
                {option.description && (
                  <span id={descriptionId} className={styles.help}>
                    {option.description}
                  </span>
                )}
              </span>
            </Radio.Root>
          )
        })}
      </RadioGroup>
    </fieldset>
  )
}
