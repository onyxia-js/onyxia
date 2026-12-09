import styles from './controls.module.css'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import {
  classNames,
  containsFocus,
  type ControlKeyEvent,
  describedBy,
  FieldFrame,
  TextInput,
} from './editors'

/** An option for a selection or segmented control. */
export type ControlOption = {
  /** Unique value within this control. */
  value: string
  /** Visible text and accessible option name. */
  label: string
  /** Optional explanatory text below the option. */
  description?: string
  /** Prevents selection and skips this option in keyboard navigation. */
  disabled?: boolean
}

type SelectBaseProps = {
  /** Stable ID of the trigger. */
  id?: string
  /** CSS class on the outer control. */
  className?: string
  /** Visible, associated field label. */
  label: string
  /** Additional accessible field instructions. */
  description?: ReactNode
  /** Visible error and accessible error description. */
  error?: ReactNode
  /** Choices displayed in order. */
  options: readonly ControlOption[]
  /** Text before any option is selected. */
  placeholder?: string
  /** Prevents interaction. */
  disabled?: boolean
  /** Adds a field to filter the choices by label. */
  searchable?: boolean
  /** Accessible name of the filter field. */
  searchLabel?: string
  /** Shown when no options match the filter. */
  emptyText?: string
  /** Name used to submit selected values with a form. */
  name?: string
}

type SingleSelectProps = SelectBaseProps & {
  /** Selects at most one option. */
  multiple?: false
  /** The controlled selection, or null for an empty selection. */
  value?: string | null
  /** The initial uncontrolled selection. */
  defaultValue?: string | null
  /** Receives a selected value. */
  onValueChange?: (value: string) => void
}

type MultipleSelectProps = SelectBaseProps & {
  /** Allows multiple options to be selected. */
  multiple: true
  /** The controlled selection. */
  value?: readonly string[]
  /** The initial uncontrolled selection. */
  defaultValue?: readonly string[]
  /** Adds a row that toggles all enabled choices matching the current filter. */
  selectAll?: boolean
  /** Accessible and visible name of the bulk-selection row. */
  selectAllLabel?: string
  /** Adds a clear button and enables Delete or Backspace on the closed trigger. */
  clearable?: boolean
  /** Accessible name of the clear button. */
  clearLabel?: string
  /** Receives the next set of selected values. */
  onValueChange?: (value: string[]) => void
}

/** Controlled or uncontrolled single- and multiple-selection props. */
export type SelectProps = SingleSelectProps | MultipleSelectProps

const allChoices = Symbol('select all')
type ChoiceKey = string | typeof allChoices

/** A shared select with a listbox, keyboard navigation and optional filtering. */
export function Select(props: SelectProps) {
  const {
    className,
    disabled,
    label,
    description,
    error,
    name,
    options,
    placeholder = 'Select an option',
    searchable,
    searchLabel = 'Filter options',
    emptyText = 'No options',
  } = props

  const generated = useId()
  const id = props.id ?? generated
  const listId = `${id}-options`
  const [inner, setInner] = useState(props.defaultValue)
  const value = props.value === undefined ? inner : props.value
  const values = typeof value === 'string' ? [value] : (value ?? [])
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const [highlight, setHighlight] = useState<ChoiceKey>()
  const wrapper = useRef<HTMLFieldSetElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const filter = useRef<HTMLInputElement>(null)
  const activeRow = useRef<HTMLButtonElement>(null)
  const typeahead = useRef({ text: '', time: 0 })

  const open = expanded && !disabled
  const search = query.trim().toLocaleLowerCase()
  const visible = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(search),
  )

  const enabled = visible.filter((option) => !option.disabled)
  const bulk = props.multiple && props.selectAll && enabled.length > 0
  const bulkLabel = (props.multiple && props.selectAllLabel) || 'Select all'
  const rows = [
    ...(bulk
      ? [{ key: allChoices as ChoiceKey, label: bulkLabel, disabled: false }]
      : []),
    ...visible.map((option) => ({
      key: option.value as ChoiceKey,
      label: option.label,
      disabled: !!option.disabled,
      description: option.description,
    })),
  ]

  const available = rows.filter((row) => !row.disabled)
  const active = open
    ? available.find((row) => row.key === highlight)
    : undefined

  const rowId = (index: number) => `${listId}-${index}`
  const activeId = active && rowId(rows.indexOf(active))

  const close = useCallback((restore = false) => {
    if (restore) {
      trigger.current?.focus()
    }

    setExpanded(false)
    setQuery('')
    setHighlight(undefined)
    typeahead.current = { text: '', time: 0 }
  }, [])

  useLayoutEffect(() => {
    if (open && searchable) {
      filter.current?.focus()
    }
  }, [open, searchable])

  useLayoutEffect(() => {
    if (activeId) {
      activeRow.current?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      })
    }
  }, [activeId])

  useEffect(() => {
    if (!open) {
      return
    }

    const dismiss = (event: Event) => {
      if (wrapper.current && !containsFocus(wrapper.current, event.target)) {
        close()
      }
    }

    document.addEventListener('pointerdown', dismiss, true)
    return () => document.removeEventListener('pointerdown', dismiss, true)
  }, [open, close])

  useEffect(() => {
    if (disabled && expanded) {
      close()
    }
  }, [disabled, expanded, close])

  const changeMultiple = (next: string[]) => {
    if (!props.multiple) {
      return
    }

    if (props.value === undefined) {
      setInner(next)
    }

    props.onValueChange?.(next)
  }

  const clear = () => {
    trigger.current?.focus()
    changeMultiple([])
    close()
  }

  const allSelected =
    enabled.length > 0 &&
    enabled.every((option) => values.includes(option.value))

  const choose = (key: ChoiceKey) => {
    if (disabled || !available.some((row) => row.key === key)) {
      return
    }

    if (props.multiple) {
      if (key === allChoices) {
        const matches = enabled.map((option) => option.value)

        changeMultiple(
          allSelected
            ? values.filter((item) => !matches.includes(item))
            : [...new Set([...values, ...matches])],
        )
      } else {
        changeMultiple(
          values.includes(key)
            ? values.filter((item) => item !== key)
            : [...values, key],
        )
      }

      setHighlight(key)
      if (searchable) {
        filter.current?.focus()
      } else {
        trigger.current?.focus()
      }
    } else if (key !== allChoices) {
      if (props.value === undefined) {
        setInner(key)
      }

      if (value !== key) {
        props.onValueChange?.(key)
      }

      close(true)
    }
  }

  const openWith = (key?: ChoiceKey) => {
    setHighlight(key)
    setExpanded(true)
  }

  const selectedRow = () =>
    available.find(
      (row) => typeof row.key === 'string' && values.includes(row.key),
    )?.key

  const navigate = (event: ControlKeyEvent, editing: boolean) => {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    ) {
      return
    }

    const index = available.findIndex((row) => row.key === active?.key)
    const last = available.length - 1

    switch (event.key) {
      case 'Escape':
        if (!open) {
          return
        }

        event.stopPropagation()
        close(true)
        break
      case 'ArrowDown':
      case 'ArrowUp': {
        const down = event.key === 'ArrowDown'

        if (open) {
          const next = down
            ? index === last
              ? 0
              : index + 1
            : index <= 0
              ? last
              : index - 1

          setHighlight(available[next]?.key)
        } else {
          const initial = down ? available[0]?.key : available[last]?.key

          openWith((!searchable && down ? selectedRow() : undefined) ?? initial)
        }

        break
      }
      case 'Home':
      case 'End':
        if (editing || !open) {
          return
        }

        setHighlight(available[event.key === 'Home' ? 0 : last]?.key)
        break
      case 'PageUp':
      case 'PageDown':
        if (!open) {
          return
        }

        setHighlight(available[event.key === 'PageUp' ? 0 : last]?.key)
        break
      case 'Enter':
      case ' ':
        if (editing && event.key === ' ') {
          return
        }

        if (open) {
          if (active) {
            choose(active.key)
          }
        } else {
          openWith(
            searchable ? undefined : (selectedRow() ?? available[0]?.key),
          )
        }

        break
      case 'Backspace':
      case 'Delete':
        if (
          editing ||
          open ||
          !props.multiple ||
          !props.clearable ||
          !values.length
        ) {
          return
        }

        clear()
        break
      default: {
        if (searchable || event.key.length !== 1 || !available.length) {
          return
        }

        const time = Date.now()
        const key = event.key.toLocaleLowerCase()
        const prior =
          time - typeahead.current.time < 600 ? typeahead.current.text : ''

        const text = prior + key

        typeahead.current = { text, time }

        const repeated = [...text].every((letter) => letter === key)
        const start = repeated ? index + 1 : Math.max(0, index)
        const match = [
          ...available.slice(start),
          ...available.slice(0, start),
        ].find((row) =>
          row.label.toLocaleLowerCase().startsWith(repeated ? key : text),
        )

        if (match) {
          openWith(match.key)
        }
      }
    }

    event.preventDefault()
  }

  const summary = options
    .filter((item) => values.includes(item.value))
    .map((item) => item.label)
    .join(', ')

  const showClear =
    props.multiple && props.clearable && values.length > 0 && !disabled

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
    >
      <fieldset
        ref={wrapper}
        aria-labelledby={`${id}-label`}
        className={classNames(styles['ox-control-select'], className)}
        onBlur={(event) => {
          if (!open) {
            return
          }

          if (event.relatedTarget) {
            if (!containsFocus(event.currentTarget, event.relatedTarget)) {
              close()
            }

            return
          }

          // Some hosts report no related target. Let focus settle before deciding.
          queueMicrotask(() => {
            if (
              wrapper.current &&
              !containsFocus(wrapper.current, document.activeElement)
            ) {
              close()
            }
          })
        }}
      >
        <div className={styles['ox-control-select-actions']}>
          <button
            id={id}
            ref={trigger}
            type="button"
            {...(!searchable && {
              role: 'combobox',
              'aria-activedescendant': activeId,
            })}
            className={`${styles['ox-control-box']} ${styles['ox-control-select-trigger']}`}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-labelledby={`${id}-label ${id}-summary`}
            aria-describedby={describedBy(id, description, error)}
            aria-invalid={error != null || undefined}
            tabIndex={open && searchable ? -1 : undefined}
            disabled={disabled}
            onClick={() =>
              open
                ? close(true)
                : openWith(
                    searchable
                      ? undefined
                      : (selectedRow() ?? available[0]?.key),
                  )
            }
            onKeyDown={(event) => navigate(event, false)}
          >
            <span id={`${id}-summary`} data-placeholder={!summary || undefined}>
              {summary || placeholder}
            </span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {showClear && !open && (
            <button
              type="button"
              className={styles['ox-control-clear']}
              aria-label={props.clearLabel ?? `Clear ${label}`}
              onClick={clear}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
        {open && (
          <div className={styles['ox-control-select-panel']}>
            {searchable && (
              <TextInput
                ref={filter}
                type="search"
                role="combobox"
                aria-label={`${label}: ${searchLabel}`}
                aria-autocomplete="list"
                aria-expanded
                aria-controls={listId}
                aria-activedescendant={activeId}
                placeholder={searchLabel}
                value={query}
                onValueChange={(next) => {
                  setQuery(next)
                  setHighlight(undefined)
                }}
                onKeyDown={(event) => navigate(event, true)}
              />
            )}
            <div
              id={listId}
              role="listbox"
              aria-labelledby={`${id}-label`}
              aria-multiselectable={props.multiple || undefined}
              className={styles['ox-control-select-list']}
            >
              {rows.map((row, index) => {
                const highlighted = row === active

                return (
                  <button
                    key={row.key === allChoices ? 'all' : `option:${row.key}`}
                    id={rowId(index)}
                    ref={highlighted ? activeRow : undefined}
                    type="button"
                    role="option"
                    aria-selected={
                      row.key === allChoices
                        ? allSelected
                        : values.includes(row.key)
                    }
                    disabled={row.disabled}
                    tabIndex={-1}
                    data-active={highlighted || undefined}
                    className={styles['ox-control-option']}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(row.key)}
                  >
                    <span>{row.label}</span>
                    {'description' in row && row.description && (
                      <span className={styles['ox-control-help']}>
                        {row.description}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            {searchable && (
              <div
                role="status"
                className={`${styles['ox-control-help']} ${styles['ox-control-select-status']}`}
              >
                {visible.length
                  ? `${visible.length} ${visible.length === 1 ? 'option' : 'options'}`
                  : emptyText}
                {props.multiple && values.length > 0
                  ? ` · ${values.length} selected`
                  : ''}
              </div>
            )}
            {!searchable && !visible.length && (
              <div role="status" className={styles['ox-control-help']}>
                {emptyText}
              </div>
            )}
          </div>
        )}
        {name &&
          values.map((key) => (
            <input
              key={key}
              type="hidden"
              name={name}
              value={key}
              disabled={disabled}
            />
          ))}
      </fieldset>
    </FieldFrame>
  )
}
