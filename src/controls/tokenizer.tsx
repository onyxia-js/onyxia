import { type ReactNode, useCallback, useMemo, useState } from 'react'
import styles from './controls.module.css'
import type { ControlOption } from './select'
import { Typeahead, type TypeaheadProps } from './typeahead'

/** Props for a searchable field with removable selections. */
export type TokenizerProps = Omit<
  TypeaheadProps,
  'value' | 'defaultValue' | 'onValueChange'
> & {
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
  ...field
}: TokenizerProps) {
  const [selection, setSelection] = useState(defaultValue)
  const selected = value ?? selection
  const selectedKeys = useMemo(
    () => new Set(selected.map((option) => option.value)),
    [selected],
  )

  const search = useCallback<NonNullable<TypeaheadProps['loadOptions']>>(
    async (query, signal) =>
      (await loadOptions?.(query, signal))?.filter(
        (option) => !selectedKeys.has(option.value),
      ) ?? [],
    [loadOptions, selectedKeys],
  )

  function change(next: readonly ControlOption[]) {
    if (value === undefined) {
      setSelection(next)
    }

    onValueChange?.(next)
  }

  return (
    <div className={styles['ox-control-tokenizer']}>
      {selected.length > 0 && (
        <ul aria-label={field.label} className={styles['ox-control-tokens']}>
          {selected.map((option) => (
            <li key={option.value} className={styles['ox-control-token']}>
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
      <Typeahead
        {...field}
        value={null}
        options={options?.filter((option) => !selectedKeys.has(option.value))}
        loadOptions={loadOptions ? search : undefined}
        onValueChange={(option) => {
          if (option && !selectedKeys.has(option.value)) {
            change([...selected, option])
          }
        }}
      />
    </div>
  )
}
