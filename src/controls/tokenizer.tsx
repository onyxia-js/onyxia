import { Rounded } from 'onyxia/polish/corners.js'
import { type ReactNode, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import type { ControlOption } from 'onyxia/controls/select.js'
import {
  SuggestionField,
  useSuggestionBindings,
  useSuggestions,
  type TypeaheadProps,
} from 'onyxia/controls/typeahead.js'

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

/** Search and manage multiple selections without prescribing token or suggestion markup. */
export function useTokenizer({
  value,
  defaultValue = [],
  onValueChange,
  disabled,
  ...options
}: Omit<
  TokenizerProps,
  'label' | 'renderOption' | 'placeholder' | 'className' | 'renderToken' | 'removeLabel'
> = {}) {
  const [selection, setSelection] = useState(defaultValue)
  const selected = value ?? selection
  function change(next: readonly ControlOption[]) {
    if (value === undefined) {
      setSelection(next)
    }

    onValueChange?.(next)
  }

  const suggestions = useSuggestions(options, selected, disabled)
  function select(option: ControlOption) {
    if (disabled || option.disabled || selected.some((item) => item.value === option.value)) {
      return
    }

    change([...selected, option])
    suggestions.changeQuery(undefined)
  }

  function remove(option: ControlOption) {
    if (disabled) {
      return
    }

    const next = selected.filter((item) => item.value !== option.value)

    if (next.length !== selected.length) {
      change(next)
    }
  }

  function clear() {
    if (!disabled && selected.length) {
      change([])
    }
  }

  const bindings = useSuggestionBindings({ search: suggestions, disabled, onSelect: select })

  return { ...bindings, selected, suggestions, select, remove, clear }
}

/** Select multiple suggestions and remove them individually. */
export function Tokenizer({
  label,
  placeholder,
  renderOption,
  renderToken,
  removeLabel,
  className,
  ...field
}: TokenizerProps) {
  const tokens = useTokenizer(field)
  const { selected, suggestions, remove } = tokens

  return (
    <div className={cx(styles.tokenizer, className)}>
      {selected.length > 0 && (
        <ul aria-label={label} className={styles.tokens}>
          {selected.map((option) => (
            <Rounded.li key={option.value} className={styles.token}>
              {renderToken ? renderToken(option) : option.label}
              <Rounded.button
                cornerRadius={4}
                type="button"
                className={styles.textAction}
                disabled={field.disabled}
                aria-label={removeLabel?.(option) ?? `Remove ${option.label}`}
                onClick={() => remove(option)}
              >
                Remove
              </Rounded.button>
            </Rounded.li>
          ))}
        </ul>
      )}
      <SuggestionField
        bindings={tokens}
        label={label}
        disabled={field.disabled}
        placeholder={placeholder}
        renderOption={renderOption}
        search={suggestions}
      />
    </div>
  )
}
