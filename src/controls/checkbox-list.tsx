import { type ReactNode, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { CheckboxInput } from 'onyxia/controls/checkbox-input.js'
import styles from './controls.module.css'
import type { ControlOption } from 'onyxia/controls/select.js'

/** A themed group for choosing any number of supplied options. */
export type CheckboxListProps = {
  /** Names the group and appears above its options. */
  label: string
  /** Choices in display order. */
  options: readonly ControlOption[]
  /** Controlled checked values. */
  value?: readonly string[]
  /** Initially checked values when uncontrolled. */
  defaultValue?: readonly string[]
  /** Receives the full collection after a user change. */
  onValueChange?: (values: string[]) => void
  /** Disables every option. */
  disabled?: boolean
  /** Prevents changes while retaining focus and form values. */
  readOnly?: boolean
  /** Lays options out across the available width. */
  horizontal?: boolean
  /** Draws a divider between rows in the vertical layout. */
  hasDividers?: boolean
  /** Field name submitted once for each checked and enabled option. */
  name?: string
  /** Extra CSS class on the group. */
  className?: string
  /** Replaces each option's label content. */
  renderOption?: (option: ControlOption) => ReactNode
}

/** A labeled checkbox group with app-owned options and shared row styling. */
export function CheckboxList({
  label,
  options,
  value,
  defaultValue = [],
  onValueChange,
  disabled,
  readOnly,
  horizontal,
  hasDividers,
  name,
  className,
  renderOption,
}: CheckboxListProps) {
  const [inner, setInner] = useState(defaultValue)
  const checked = value ?? inner

  return (
    <fieldset disabled={disabled} className={cx(styles.choiceGroup, className)}>
      <legend>{label}</legend>
      <div
        className={styles.choiceList}
        data-horizontal={horizontal || undefined}
        data-dividers={(!horizontal && hasDividers) || undefined}
      >
        {options.map((option) => (
          <CheckboxInput
            key={option.value}
            name={name}
            value={option.value}
            aria-label={option.label}
            label={renderOption ? renderOption(option) : option.label}
            description={option.description}
            disabled={disabled || option.disabled}
            readOnly={readOnly}
            checked={checked.includes(option.value)}
            onChange={(event) => {
              const next = event.currentTarget.checked
              const changed = next
                ? [...new Set([...checked, option.value])]
                : checked.filter((selected) => selected !== option.value)

              if (value === undefined) {
                setInner(changed)
              }

              onValueChange?.(changed)
            }}
          />
        ))}
      </div>
    </fieldset>
  )
}
