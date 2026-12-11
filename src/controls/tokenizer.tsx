import { type ReactNode, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import type { ControlOption } from 'onyxia/controls/select.js'
import { SuggestionField, type TypeaheadProps } from 'onyxia/controls/typeahead.js'

/** Props for a searchable field with removable selections. */
export type TokenizerProps = Omit<
  TypeaheadProps,
  'value' | 'defaultValue' | 'onValueChange' | 'className'
> & {
  /** Extra CSS class on the token field wrapper. */
  className?: string
  /** Controlled selections, in display order. */
  value?: readonly ControlOption[]
  /** Initial selections when uncontrolled. */
  defaultValue?: readonly ControlOption[]
  /** Receives the complete list after an addition or removal. */
  onValueChange?: (value: readonly ControlOption[]) => void
  /** Renders the label content of a selected token. */
  renderToken?: (option: ControlOption) => ReactNode
  /** Formats the accessible name of each remove button. */
  removeLabel?: (option: ControlOption) => string
}

/** Select multiple suggestions and remove them individually. */
export function Tokenizer({
  value,
  defaultValue = [],
  onValueChange,
  options,
  loadOptions,
  renderToken,
  removeLabel,
  className,
  ...field
}: TokenizerProps) {
  const [selection, setSelection] = useState(defaultValue)
  const selected = value ?? selection
  function change(next: readonly ControlOption[]) {
    if (value === undefined) {
      setSelection(next)
    }

    onValueChange?.(next)
  }

  return (
    <div className={cx(styles.tokenizer, className)}>
      {selected.length > 0 && (
        <ul aria-label={field.label} className={styles.tokens}>
          {selected.map((option) => (
            <li key={option.value} className={styles.token}>
              {renderToken ? renderToken(option) : option.label}
              <button
                type="button"
                disabled={field.disabled}
                aria-label={removeLabel?.(option) ?? `Remove ${option.label}`}
                onClick={() =>
                  change(selected.filter((item) => item.value !== option.value))
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <SuggestionField
        {...field}
        multiple
        selection={selected}
        options={options}
        loadOptions={loadOptions}
        onSelection={change}
      />
    </div>
  )
}
