import { createAsyncOptions } from '@ui-sdk/core/async-options'
import { combobox } from '@ui-sdk/core/combobox'
import {
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

import { createParts } from 'onyxia/ui-sdk/index.js'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { containsFocus, FieldFrame } from 'onyxia/controls/editors.js'
import type { ControlOption } from 'onyxia/controls/select.js'

/** Configuration for searching and navigating a list of suggestions. */
export type TypeaheadSearchOptions = {
  /** Local options filtered by label when no loader is supplied. */
  options?: readonly ControlOption[]
  /** Loads suggestions for the current query. Pass the signal to the transport. */
  loadOptions?: (
    query: string,
    signal: AbortSignal,
  ) => Promise<readonly ControlOption[]>
  /** Delay before starting a remote search, in milliseconds. Defaults to 150. */
  debounceMs?: number
  /** Minimum trimmed query length. Use zero to show suggestions on focus. */
  minQueryLength?: number
}

/** State and actions shared by the styled control and custom renderers. */
export function useTypeahead({
  options,
  loadOptions,
  debounceMs = 150,
  minQueryLength = 1,
}: TypeaheadSearchOptions) {
  const [draft, setDraft] = useState<string>()
  const [composing, setComposing] = useState(false)
  const [highlight, setHighlight] = useState<string>()
  const query = draft?.trim()
  const open = query !== undefined && Array.from(query).length >= minQueryLength
  const search = useMemo(
    () =>
      createAsyncOptions<ControlOption>(
        async (query, { signal }) => [
          ...((await loadOptions?.(query, signal)) ?? []),
        ],
        { debounce: debounceMs },
      ),
    [loadOptions, debounceMs],
  )

  const response = useSyncExternalStore(
    search.subscribe,
    search.getState,
    search.getState,
  )

  useEffect(() => () => search.cancel(), [search])

  useEffect(() => {
    if (!loadOptions || !open || composing || query === undefined) {
      search.cancel()
      return
    }

    search.setQuery(query)
  }, [search, loadOptions, open, composing, query])

  const current = !composing && response.query === query
  const results = !open
    ? []
    : loadOptions
      ? current && response.status === 'idle'
        ? response.items
        : []
      : (options ?? []).filter((option) =>
          option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
        )

  const enabled = results.filter((option) => !option.disabled)
  const active = enabled.find((option) => option.value === highlight)
  const status: 'ready' | 'error' | 'loading' =
    !open || !loadOptions
      ? 'ready'
      : current && response.status === 'error'
        ? 'error'
        : current && response.status === 'idle'
          ? 'ready'
          : 'loading'

  function changeQuery(next: string | undefined, isComposing = false) {
    setDraft(next)
    setComposing(isComposing)
    setHighlight(undefined)
  }

  function move(direction: -1 | 1) {
    if (!enabled.length) {
      return
    }

    const index = active ? enabled.indexOf(active) : direction === 1 ? -1 : 0

    setHighlight(
      enabled[(index + direction + enabled.length) % enabled.length].value,
    )
  }

  return { draft, open, results, active, status, changeQuery, move }
}

/** Props for a single-selection field with local or remote suggestions. */
export type TypeaheadProps = TypeaheadSearchOptions & {
  /** Visible field and accessible list label. */
  label: string
  /** Controlled selection. Pass null for an empty selection. */
  value?: ControlOption | null
  /** Initial selection when uncontrolled. */
  defaultValue?: ControlOption | null
  /** Receives the chosen option or null when cleared. */
  onValueChange?: (value: ControlOption | null) => void
  /** Placeholder when no option is selected. */
  placeholder?: string
  /** Disables editing and selection. */
  disabled?: boolean
  /** Extra CSS class on the editable suggestion control. */
  className?: string
  /** Renders the content of a suggestion. */
  renderOption?: (option: ControlOption) => ReactNode
}

const SuggestionParts = createParts(combobox, {
  root: 'fieldset',
  input: 'input',
  content: 'div',
  list: 'div',
  item: 'div',
  status: 'div',
})

type SuggestionFieldProps = Omit<
  TypeaheadProps,
  'value' | 'defaultValue' | 'onValueChange'
> &
  (
    | {
        multiple?: false
        selection: ControlOption | null
        onSelection: (next: ControlOption | null) => void
      }
    | {
        multiple: true
        selection: readonly ControlOption[]
        onSelection: (next: ControlOption[]) => void
      }
  )

export function SuggestionField(props: SuggestionFieldProps) {
  const { label, placeholder, disabled, renderOption } = props
  const id = useId()
  const search = useTypeahead(props)
  const [expanded, setExpanded] = useState(false)
  const selected = props.multiple
    ? props.selection
    : props.selection
      ? [props.selection]
      : []

  const results = props.multiple
    ? search.results.filter(
        (option) => !selected.some((item) => item.value === option.value),
      )
    : search.results

  const display = props.multiple ? '' : (props.selection?.label ?? '')

  function changeSelection(value: string | string[] | null) {
    if (props.multiple && Array.isArray(value)) {
      const known = new Map(
        [...props.selection, ...results].map((option) => [
          option.value,
          option,
        ]),
      )

      props.onSelection(
        value.flatMap((key) => {
          const option = known.get(key)

          return option ? [option] : []
        }),
      )

      setExpanded(false)
      search.changeQuery(undefined)
    } else if (!props.multiple) {
      const option = results.find((result) => result.value === value)

      if (option || value === null) {
        props.onSelection(option ?? null)
        setExpanded(false)
        search.changeQuery(undefined)
      }
    }
  }

  return (
    <FieldFrame id={id} label={label} disabled={disabled}>
      <SuggestionParts.Root
        className={cx(styles.select, props.className)}
        {...(props.multiple
          ? {
              multiple: true as const,
              value: selected.map((option) => option.value),
            }
          : { multiple: false as const, value: selected[0]?.value ?? null })}
        onValueChange={changeSelection}
        itemToLabel={(value) =>
          [...selected, ...results].find((option) => option.value === value)
            ?.label ?? value
        }
        query={search.draft ?? display}
        onQueryChange={(query, details) => {
          if (details.reason === 'input-change') {
            search.changeQuery(query, details.composing)
            setExpanded(true)
          }
        }}
        open={expanded && search.open && !disabled}
        onOpenChange={(open) => {
          setExpanded(open)
          if (!open) {
            search.changeQuery(undefined)
          }
        }}
        filter={false}
        items={results}
        status={search.status === 'ready' ? 'idle' : search.status}
        onBlur={(event) => {
          if (!containsFocus(event.currentTarget, event.relatedTarget)) {
            setExpanded(false)
            search.changeQuery(undefined)
          }
        }}
        autoHighlight
        modal={false}
        disabled={disabled}
      >
        <SuggestionParts.Input
          id={id}
          aria-labelledby={`${id}-label`}
          className={styles.box}
          placeholder={placeholder}
          onFocus={() => {
            search.changeQuery(display)
            setExpanded(true)
          }}
        />
        {!props.multiple && props.selection && !disabled && (
          <button type="button" onClick={() => changeSelection(null)}>
            Clear {label}
          </button>
        )}
        <SuggestionParts.Content className={styles.selectPanel}>
          <SuggestionParts.List
            aria-labelledby={`${id}-label`}
            className={styles.selectList}
          >
            {results.map((option) => (
              <SuggestionParts.Item
                key={option.value}
                value={option.value}
                label={option.label}
                disabled={option.disabled}
                className={styles.option}
              >
                {renderOption ? renderOption(option) : option.label}
              </SuggestionParts.Item>
            ))}
          </SuggestionParts.List>
          {(search.status !== 'ready' || !results.length) && (
            <SuggestionParts.Status className={styles.help}>
              {search.status === 'loading'
                ? 'Searching…'
                : search.status === 'error'
                  ? 'Search failed'
                  : 'No results'}
            </SuggestionParts.Status>
          )}
        </SuggestionParts.Content>
      </SuggestionParts.Root>
    </FieldFrame>
  )
}

/**
 * Search-as-you-type field that commits one suggestion.
 *
 * @featured
 */
export function Typeahead({
  value,
  defaultValue = null,
  onValueChange,
  ...props
}: TypeaheadProps) {
  const [selection, setSelection] = useState(defaultValue)

  return (
    <SuggestionField
      {...props}
      selection={value === undefined ? selection : value}
      onSelection={(option) => {
        if (value === undefined) {
          setSelection(option)
        }

        onValueChange?.(option)
      }}
    />
  )
}
