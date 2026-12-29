import { Rounded } from 'onyxia/polish/corners.js'
import { type ReactNode, useId, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import type { ControlOption } from 'onyxia/controls/select.js'

/** Settings for a labeled list that allows one selected option. */
export type RadioListProps = {
  /** Controlled selected value. */
  value?: string | null
  /** Initial selected value. */
  defaultValue?: string | null
  /** Receives the selected value. */
  onValueChange?: (value: string | null) => void
  /** Disables every choice. */
  disabled?: boolean
  /** Keeps the value submitted and focusable, but prevents changes. */
  readOnly?: boolean
  /** Requires a selected choice before form submission. */
  required?: boolean
  /** Name used to submit the selected value. */
  name?: string
  /** ID of the form to submit with. */
  form?: string
  /** Visible and accessible group label. */
  label: string
  /** Choices in display order. */
  options: readonly ControlOption[]
  /** Lays options out across the available width. */
  horizontal?: boolean
  /** Draws a divider between vertical rows. */
  hasDividers?: boolean
  /** Extra CSS class for the group. */
  className?: string
  /** Replaces each option's label content. */
  renderOption?: (option: ControlOption) => ReactNode
}

/** An Onyxia-styled choice list with native radio keyboard and form behavior. */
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
  const [inner, setInner] = useState(group.defaultValue)
  const value = group.value === undefined ? inner : group.value
  const name = group.name ?? id

  function select(next: string) {
    if (group.readOnly || group.disabled) {
      return
    }

    if (group.value === undefined) {
      setInner(next)
    }

    group.onValueChange?.(next)
  }

  return (
    <fieldset
      disabled={group.disabled}
      className={cx(styles.choiceGroup, className)}
      aria-disabled={group.readOnly || undefined}
    >
      <legend id={id}>{label}</legend>
      <div
        className={styles.choiceList}
        data-horizontal={horizontal || undefined}
        data-dividers={(!horizontal && hasDividers) || undefined}
      >
        {options.map((option, index) => {
          const descriptionId = `${id}-description-${index}`

          return (
            <Rounded.label
              key={option.value}
              className={styles.choiceRow}
              data-disabled={group.disabled || option.disabled || undefined}
            >
              <input
                type="radio"
                role="radio"
                aria-label={option.label}
                name={name}
                value={option.value}
                form={group.form}
                required={group.required}
                checked={value === option.value}
                disabled={group.disabled || option.disabled}
                aria-describedby={option.description ? descriptionId : undefined}
                className={styles.radioBox}
                onChange={() => select(option.value)}
                onClick={(event) => {
                  if (group.readOnly) {
                    event.preventDefault()
                  }
                }}
              />
              <span className={styles.choiceCopy}>
                <span>{renderOption ? renderOption(option) : option.label}</span>
                {option.description && (
                  <span id={descriptionId} className={styles.help}>
                    {option.description}
                  </span>
                )}
              </span>
            </Rounded.label>
          )
        })}
      </div>
    </fieldset>
  )
}
