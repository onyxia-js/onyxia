import { Rounded } from 'onyxia/polish/corners.js'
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
  /** Change this key to discard remote results and reload the current query for another dataset. */
  dataScope?: string | number
  /** Delay before starting a remote search, in milliseconds. Defaults to 150. */
  debounceMs?: number
  /** Minimum trimmed query length. Use zero to show suggestions on focus. */
  minQueryLength?: number
}

export function useSuggestions(
  { options, loadOptions, dataScope, debounceMs = 150, minQueryLength = 1 }: TypeaheadSearchOptions,
  excluded?: readonly ControlOption[],
  disabled = false,
) {
  const [draft, setDraft] = useState<string>()
  const [composing, setComposing] = useState(false)
  const [highlight, setHighlight] = useState<string>()
  const query = draft?.trim()
  const open = !disabled && query !== undefined && Array.from(query).length >= minQueryLength
  // Inline loaders can change identity on each render of a custom search surface.
  const loader = useRef(loadOptions)

  useEffect(() => {
    loader.current = loadOptions
  }, [loadOptions])

  const remote = Boolean(loadOptions)
  const request = useMemo(
    () => (remote && open && !composing ? { query, debounceMs } : undefined),
    [query, remote, open, composing, debounceMs, dataScope],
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
  const active = enabled.find((option) => option.value === highlight) ?? enabled.at(0)

  function changeQuery(next: string | undefined, isComposing = false) {
    if (disabled && next !== undefined) {
      return
    }

    setDraft(next)
    setComposing(isComposing)
    setHighlight(undefined)
  }

  useEffect(() => {
    if (disabled) {
      changeQuery(undefined)
    }
  }, [disabled])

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

type SuggestionFieldProps = Pick<
  TypeaheadProps,
  'label' | 'placeholder' | 'disabled' | 'renderOption' | 'className'
> & {
  search: ReturnType<typeof useSuggestions>
  selection?: ControlOption | null
  onClear?: () => void
}

export function useSuggestionBindings(
  props: Pick<SuggestionFieldProps, 'search' | 'disabled' | 'selection'> & {
    onSelect: (option: ControlOption) => void
  },
) {
  const { disabled } = props
  const id = useId()
  const search = props.search
  const { results, active, changeQuery } = search
  const open = search.open && !disabled
  const display = props.selection?.label ?? ''
  const composing = useRef(false)
  const activeElement = useRef<HTMLDivElement>(null)
  const listId = id + '-list'

  useEffect(() => {
    activeElement.current?.scrollIntoView?.({ block: 'nearest' })
  }, [active?.value])

  function choose(option: ControlOption) {
    if (disabled || option.disabled) {
      return
    }

    props.onSelect(option)
  }

  return {
    id,
    labelProps: { id: id + '-label', htmlFor: id },
    rootProps: {
      onBlur: (event) => {
        if (!containsFocus(event.currentTarget, event.relatedTarget)) {
          composing.current = false
          changeQuery(undefined)
        }
      },
    } satisfies import('react').JSX.IntrinsicElements['div'],
    inputProps: {
      id,
      role: 'combobox',
      autoComplete: 'off',
      'aria-autocomplete': 'list',
      'aria-expanded': open,
      'aria-controls': open ? listId : undefined,
      'aria-activedescendant': open && active ? listId + '-' + results.indexOf(active) : undefined,
      disabled,
      value: search.draft ?? display,
      onFocus: () => changeQuery(display),
      onClick: () => {
        if (search.draft === undefined) {
          changeQuery(display)
        }
      },
      onCompositionStart: (event) => {
        composing.current = true
        changeQuery(event.currentTarget.value, true)
      },
      onCompositionEnd: (event) => {
        composing.current = false
        changeQuery(event.currentTarget.value)
      },
      onChange: (event) => changeQuery(event.currentTarget.value, composing.current),
      onKeyDown: (event) => {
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
      },
    } satisfies import('react').JSX.IntrinsicElements['input'],
    listProps: {
      id: listId,
      role: 'listbox',
      'aria-labelledby': id + '-label',
    } satisfies import('react').JSX.IntrinsicElements['div'],
    getOptionProps: (option: ControlOption, index = results.indexOf(option)) =>
      ({
        id: listId + '-' + index,
        ref: active === option ? activeElement : undefined,
        role: 'option',
        'aria-selected': props.selection?.value === option.value,
        'aria-disabled': option.disabled,
        'data-highlighted': active === option || undefined,
        onMouseDown: (event) => event.preventDefault(),
        onClick: () => choose(option),
      }) satisfies import('react').JSX.IntrinsicElements['div'] & Record<`data-${string}`, unknown>,
  }
}

export function SuggestionField(
  props: SuggestionFieldProps & { bindings: ReturnType<typeof useSuggestionBindings> },
) {
  const { bindings, label, placeholder, disabled, renderOption } = props
  const { id } = bindings
  const { results, status, open } = props.search

  return (
    <FieldFrame id={id} label={label} disabled={disabled}>
      <div
        className={cx(styles.select, styles.selectActions, props.className)}
        {...bindings.rootProps}
      >
        <Rounded.input
          {...bindings.inputProps}
          className={cx(styles.box, styles.editor)}
          placeholder={placeholder}
        />
        {props.selection && !disabled && (
          <Rounded.button
            cornerRadius={4}
            type="button"
            className={styles.textAction}
            onClick={() => {
              props.onClear?.()
            }}
          >
            Clear {label}
          </Rounded.button>
        )}
        {open && (
          <Rounded.div className={styles.selectPanel}>
            <div {...bindings.listProps} className={styles.selectList}>
              {results.map((option, index) => (
                <Rounded.div
                  key={option.value}
                  {...bindings.getOptionProps(option, index)}
                  className={styles.option}
                >
                  {renderOption ? renderOption(option) : option.label}
                </Rounded.div>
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
          </Rounded.div>
        )}
      </div>
    </FieldFrame>
  )
}

/**
 * Bind a single-selection combobox with automatic highlighting and keyboard navigation.
 */
export function useTypeahead({
  value,
  defaultValue = null,
  onValueChange,
  ...props
}: Omit<TypeaheadProps, 'label' | 'renderOption' | 'className' | 'placeholder'> = {}) {
  const [selection, setSelection] = useState(defaultValue)

  const search = useSuggestions(props, undefined, props.disabled)
  function choose(option: ControlOption | null) {
    if (props.disabled || option?.disabled) {
      return
    }

    if (value === undefined) {
      setSelection(option)
    }

    onValueChange?.(option)
    search.changeQuery(undefined)
  }

  const selected = value === undefined ? selection : value
  const bindings = useSuggestionBindings({
    search,
    disabled: props.disabled,
    selection: selected,
    onSelect: choose,
  })

  return { ...search, ...bindings, selected, select: choose, clear: () => choose(null) }
}

/** Search-as-you-type field that commits one suggestion.
 * @featured
 */
export function Typeahead(props: TypeaheadProps) {
  const field = useTypeahead(props)

  return (
    <SuggestionField
      {...props}
      bindings={field}
      search={field}
      selection={field.selected}
      onClear={field.clear}
    />
  )
}
