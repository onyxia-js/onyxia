import { type ReactNode, useEffect, useId, useState } from 'react'
import styles from './controls.module.css'
import { containsFocus, TextInput } from './editors'
import type { ControlOption } from './select'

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
  const [highlight, setHighlight] = useState<string>()
  const [request, setRequest] = useState<{
    query: string
    loader: NonNullable<TypeaheadSearchOptions['loadOptions']>
    options?: readonly ControlOption[]
  }>()

  const query = draft?.trim()
  const open = query !== undefined && Array.from(query).length >= minQueryLength

  useEffect(() => {
    if (!open || query === undefined || !loadOptions) {
      return
    }

    const controller = new AbortController()

    setRequest(undefined)

    const timer = setTimeout(async () => {
      try {
        const options = await loadOptions(query, controller.signal)

        if (!controller.signal.aborted) {
          setRequest({ query, loader: loadOptions, options })
        }
      } catch {
        if (!controller.signal.aborted) {
          setRequest({ query, loader: loadOptions })
        }
      }
    }, debounceMs)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, query, loadOptions, debounceMs])

  const response =
    request?.query === query && request?.loader === loadOptions
      ? request
      : undefined

  const results = !open
    ? []
    : loadOptions
      ? (response?.options ?? [])
      : (options ?? []).filter((option) =>
          option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
        )

  const enabled = results.filter((option) => !option.disabled)
  const active = enabled.find((option) => option.value === highlight)
  const status =
    !open || !loadOptions
      ? 'ready'
      : !response
        ? 'loading'
        : response.options
          ? 'ready'
          : 'error'

  function changeQuery(next: string | undefined) {
    if (next?.trim() !== query) {
      setRequest(undefined)
    }

    setDraft(next)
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
  /** Renders the content of a suggestion. */
  renderOption?: (option: ControlOption) => ReactNode
}

/** Search-as-you-type field that commits one suggestion. */
export function Typeahead({
  label,
  value,
  defaultValue = null,
  onValueChange,
  placeholder,
  disabled,
  renderOption,
  ...search
}: TypeaheadProps) {
  const id = useId()
  const listId = `${id}-list`
  const [selection, setSelection] = useState(defaultValue)
  const selected = value === undefined ? selection : value
  const state = useTypeahead(search)
  const open = state.open && !disabled
  const activeIndex = state.active ? state.results.indexOf(state.active) : -1

  function choose(option: ControlOption | null) {
    if (value === undefined) {
      setSelection(option)
    }

    onValueChange?.(option)
    state.changeQuery(undefined)
  }

  return (
    <fieldset
      aria-label={label}
      className={styles['ox-control-select']}
      onBlur={(event) => {
        if (!containsFocus(event.currentTarget, event.relatedTarget)) {
          state.changeQuery(undefined)
        }
      }}
    >
      <TextInput
        id={id}
        label={label}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={
          open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
        }
        value={state.draft ?? selected?.label ?? ''}
        onValueChange={state.changeQuery}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={() => state.changeQuery(selected?.label ?? '')}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            if (state.draft === undefined) {
              state.changeQuery('')
            } else {
              state.move(event.key === 'ArrowDown' ? 1 : -1)
            }
          } else if (open && event.key === 'Escape') {
            event.preventDefault()
            state.changeQuery(undefined)
          } else if (
            open &&
            event.key === 'Enter' &&
            !event.nativeEvent.isComposing
          ) {
            const option =
              state.active ?? state.results.find((result) => !result.disabled)

            if (option) {
              event.preventDefault()
              choose(option)
            }
          }
        }}
      />
      {selected && !disabled && (
        <button type="button" onClick={() => choose(null)}>
          Clear {label}
        </button>
      )}
      {open && (
        <div className={styles['ox-control-select-panel']}>
          <div
            id={listId}
            role="listbox"
            aria-label={label}
            className={styles['ox-control-select-list']}
          >
            {state.results.map((option, index) => (
              <button
                key={option.value}
                id={`${listId}-${index}`}
                type="button"
                role="option"
                aria-selected={selected?.value === option.value}
                disabled={option.disabled}
                tabIndex={-1}
                data-active={activeIndex === index || undefined}
                className={styles['ox-control-option']}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                {renderOption ? renderOption(option) : option.label}
              </button>
            ))}
          </div>
          {(state.status !== 'ready' || !state.results.length) && (
            <div role="status" className={styles['ox-control-help']}>
              {state.status === 'loading'
                ? 'Searching…'
                : state.status === 'error'
                  ? 'Search failed'
                  : 'No results'}
            </div>
          )}
        </div>
      )}
    </fieldset>
  )
}
