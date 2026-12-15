import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { containsFocus, FieldFrame } from 'onyxia/controls/editors.js'
import type { ControlOption } from 'onyxia/controls/select.js'

/** Configuration for searching and navigating a list of suggestions. */
export type TypeaheadSearchOptions = {
  /** Local options filtered by label when no loader is supplied. */
  options?: readonly ControlOption[]
  /** Loads suggestions for the current query. Pass the signal to the transport. */
  loadOptions?: (query: string, signal: AbortSignal) => Promise<readonly ControlOption[]>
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
  return useSuggestions({ options, loadOptions, debounceMs, minQueryLength })
}

function useSuggestions(
  { options, loadOptions, debounceMs = 150, minQueryLength = 1 }: TypeaheadSearchOptions,
  excluded?: readonly ControlOption[],
  autoHighlight = false,
) {
  const [draft, setDraft] = useState<string>()
  const [composing, setComposing] = useState(false)
  const [highlight, setHighlight] = useState<string>()
  const query = draft?.trim()
  const open = query !== undefined && Array.from(query).length >= minQueryLength
  // Inline loaders can change identity on each render of a custom search surface.
  const loader = useRef(loadOptions)

  useEffect(() => {
    loader.current = loadOptions
  }, [loadOptions])

  const remote = Boolean(loadOptions)
  const request = useMemo(
    () => (remote && open && !composing ? { query, debounceMs } : undefined),
    [query, remote, open, composing, debounceMs],
  )

  const [response, setResponse] = useState<{
    request: NonNullable<typeof request>
    items: readonly ControlOption[] | null
  }>()

  useEffect(() => {
    if (!request) {
      return
    }

    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(async () => {
      try {
        const items = (await loader.current?.(request.query, signal)) ?? []

        if (!signal.aborted) {
          setResponse({ request, items })
        }
      } catch {
        if (!signal.aborted) {
          setResponse({ request, items: null })
        }
      }
    }, request.debounceMs)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [request])

  // Reopening the same query starts a new request, even if the loader ignores abort.
  const items = request && response?.request === request ? response.items : undefined
  const status: 'ready' | 'error' | 'loading' =
    !open || !loadOptions
      ? 'ready'
      : items === undefined
        ? 'loading'
        : items === null
          ? 'error'
          : 'ready'

  const matches = !open
    ? []
    : loadOptions
      ? (items ?? [])
      : (options ?? []).filter((option) =>
          option.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
        )

  const results = matches.filter((option) => !excluded?.some((item) => item.value === option.value))
  const enabled = results.filter((option) => !option.disabled)
  const active =
    enabled.find((option) => option.value === highlight) ?? (autoHighlight ? enabled[0] : undefined)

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

    setHighlight(enabled[(index + direction + enabled.length) % enabled.length].value)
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

type SuggestionFieldProps = Omit<TypeaheadProps, 'value' | 'defaultValue' | 'onValueChange'> &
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
  const search = useSuggestions(props, props.multiple ? props.selection : undefined, true)
  const { results, active, status, changeQuery } = search
  const open = search.open && !disabled
  const display = props.multiple ? '' : (props.selection?.label ?? '')
  const composing = useRef(false)
  const activeElement = useRef<HTMLDivElement>(null)
  const listId = id + '-list'

  useEffect(() => {
    if (disabled) {
      changeQuery(undefined)
    }
  }, [disabled])

  useEffect(() => {
    activeElement.current?.scrollIntoView?.({ block: 'nearest' })
  }, [active?.value])

  function choose(option: ControlOption) {
    if (disabled || option.disabled) {
      return
    }

    if (props.multiple) {
      props.onSelection([...props.selection, option])
    } else {
      props.onSelection(option)
    }

    changeQuery(undefined)
  }

  return (
    <FieldFrame id={id} label={label} disabled={disabled}>
      <div
        className={cx(styles.select, props.className)}
        onBlur={(event) => {
          if (!containsFocus(event.currentTarget, event.relatedTarget)) {
            composing.current = false
            changeQuery(undefined)
          }
        }}
      >
        <input
          id={id}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={
            open && active ? listId + '-' + results.indexOf(active) : undefined
          }
          className={styles.box}
          placeholder={placeholder}
          disabled={disabled}
          value={search.draft ?? display}
          onFocus={() => changeQuery(display)}
          onClick={() => {
            if (search.draft === undefined) {
              changeQuery(display)
            }
          }}
          onCompositionStart={(event) => {
            composing.current = true
            changeQuery(event.currentTarget.value, true)
          }}
          onCompositionEnd={(event) => {
            composing.current = false
            changeQuery(event.currentTarget.value)
          }}
          onChange={(event) => changeQuery(event.currentTarget.value, composing.current)}
          onKeyDown={(event) => {
            if (composing.current || event.nativeEvent.isComposing) {
              return
            }

            if (event.key === 'Escape' && search.draft !== undefined) {
              event.preventDefault()
              event.stopPropagation()
              changeQuery(undefined)
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              if (!open) {
                changeQuery(display)
              } else {
                search.move(event.key === 'ArrowDown' ? 1 : -1)
              }
            } else if (event.key === 'Enter' && open && active) {
              event.preventDefault()
              choose(active)
            }
          }}
        />
        {!props.multiple && props.selection && !disabled && (
          <button
            type="button"
            onClick={() => {
              props.onSelection(null)
              changeQuery(undefined)
            }}
          >
            Clear {label}
          </button>
        )}
        {open && (
          <div className={styles.selectPanel}>
            <div
              id={listId}
              role="listbox"
              aria-labelledby={id + '-label'}
              className={styles.selectList}
            >
              {results.map((option, index) => (
                <div
                  key={option.value}
                  id={listId + '-' + index}
                  ref={active === option ? activeElement : undefined}
                  role="option"
                  aria-selected={!props.multiple && props.selection?.value === option.value}
                  aria-disabled={option.disabled}
                  data-highlighted={active === option || undefined}
                  className={styles.option}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                >
                  {renderOption ? renderOption(option) : option.label}
                </div>
              ))}
            </div>
            {(status !== 'ready' || !results.length) && (
              <div role="status" className={styles.help}>
                {status === 'loading'
                  ? 'Searching…'
                  : status === 'error'
                    ? 'Search failed'
                    : 'No results'}
              </div>
            )}
          </div>
        )}
      </div>
    </FieldFrame>
  )
}

/**
 * Search-as-you-type field that commits one suggestion.
 *
 * @featured
 */
export function Typeahead({ value, defaultValue = null, onValueChange, ...props }: TypeaheadProps) {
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
