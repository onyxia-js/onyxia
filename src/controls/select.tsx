import { Rounded } from 'onyxia/polish/corners.js'
import { platform, useWindowSize } from 'one'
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

import { cx } from 'onyxia/cx/index.js'
import {
  containsFocus,
  type ControlKeyEvent,
  describedBy,
  FieldFrame,
} from 'onyxia/controls/editors.js'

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

/** Visible parts of the Select that accept caller-supplied CSS classes. */
export type SelectPart =
  | 'field'
  | 'label'
  | 'description'
  | 'error'
  | 'root'
  | 'actions'
  | 'trigger'
  | 'value'
  | 'icon'
  | 'clear'
  | 'clearIcon'
  | 'content'
  | 'input'
  | 'list'
  | 'item'
  | 'itemLabel'
  | 'itemDescription'
  | 'status'

/** Popup presentation used by the Select. */
export type SelectPresentation = 'popover' | 'sheet' | 'auto'

type SelectBaseProps = {
  /** Stable ID of the trigger. */
  id?: string
  /** CSS class on the outer control. */
  className?: string
  /** Classes for the individual parts of the control. */
  classNames?: Partial<Record<SelectPart, string>>
  /** Omit the control's default CSS classes so the caller can supply its own. */
  unstyled?: boolean
  /** Replaces the decorative trigger chevron. Pass null to omit it. */
  icon?: ReactNode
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
  /**
   * Uses a custom bottom sheet on small touch screens when set to `auto`.
   * Defaults to `auto`; choose `popover` or `sheet` to force one presentation.
   */
  presentation?: SelectPresentation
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
  /** Replaces the decorative clear icon. Pass null to omit it. */
  clearIcon?: ReactNode
  /** Receives the next set of selected values. */
  onValueChange?: (value: string[]) => void
}

/** Controlled or uncontrolled single- and multiple-selection props. */
export type SelectProps = SingleSelectProps | MultipleSelectProps

const allChoices = Symbol('select all')
type ChoiceKey = string | typeof allChoices

/** Manage single or multiple selection, search, focus, keyboard input and adaptive presentation. */
export function useSelect(props: SelectProps) {
  const {
    disabled,
    label,
    description,
    error,
    options,
    searchable,
    searchLabel = 'Filter options',
  } = props

  const { width } = useWindowSize()
  const compact =
    width < 600 &&
    (platform === 'ios' ||
      platform === 'android' ||
      (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches))

  const sheet =
    props.presentation === 'sheet' ||
    ((!props.presentation || props.presentation === 'auto') && compact)

  const generated = useId()
  const id = props.id ?? generated
  const listId = `${id}-options`
  const [inner, setInner] = useState(props.defaultValue)
  const value = props.value === undefined ? inner : props.value
  const values = typeof value === 'string' ? [value] : (value ?? [])
  const selectedValues = new Set(values)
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
  const visible = options.filter((option) => option.label.toLocaleLowerCase().includes(search))

  const enabled = visible.filter((option) => !option.disabled)
  const bulk = props.multiple && props.selectAll && enabled.length > 0
  const bulkLabel = (props.multiple && props.selectAllLabel) || 'Select all'
  const rows = [
    ...(bulk ? [{ key: allChoices as ChoiceKey, label: bulkLabel, disabled: false }] : []),
    ...visible.map((option) => ({
      key: option.value as ChoiceKey,
      label: option.label,
      disabled: !!option.disabled,
      description: option.description,
    })),
  ]

  const available = rows.filter((row) => !row.disabled)
  const active = open ? available.find((row) => row.key === highlight) : undefined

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
      activeRow.current?.scrollIntoView?.({
        block: 'nearest',
        inline: 'nearest',
      })
    }
  }, [activeId])

  useEffect(() => {
    if (!open || typeof document === 'undefined') {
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
    if (!showClear) {
      return
    }

    trigger.current?.focus()
    changeMultiple([])
    close()
  }

  const allSelected =
    enabled.length > 0 && enabled.every((option) => selectedValues.has(option.value))

  const choose = (key: ChoiceKey) => {
    if (disabled || !available.some((row) => row.key === key)) {
      return
    }

    if (props.multiple) {
      if (key === allChoices) {
        const matches = new Set(enabled.map((option) => option.value))

        changeMultiple(
          allSelected
            ? values.filter((item) => !matches.has(item))
            : [...new Set([...values, ...matches])],
        )
      } else {
        changeMultiple(
          selectedValues.has(key) ? values.filter((item) => item !== key) : [...values, key],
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
    if (disabled) {
      return
    }

    setHighlight(key)
    setExpanded(true)
  }

  const selectedRow = () =>
    available.find((row) => typeof row.key === 'string' && selectedValues.has(row.key))?.key

  const navigate = (event: ControlKeyEvent, editing: boolean) => {
    if (
      disabled ||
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
          const next = down ? (index === last ? 0 : index + 1) : index <= 0 ? last : index - 1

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
          show()
        }

        break
      case 'Backspace':
      case 'Delete':
        if (editing || open || !props.multiple || !props.clearable || !values.length) {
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
        const prior = time - typeahead.current.time < 600 ? typeahead.current.text : ''

        const text = prior + key

        typeahead.current = { text, time }

        const repeated = [...text].every((letter) => letter === key)
        const start = repeated ? index + 1 : Math.max(0, index)
        const match = [...available.slice(start), ...available.slice(0, start)].find((row) =>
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
    .filter((item) => selectedValues.has(item.value))
    .map((item) => item.label)
    .join(', ')

  const showClear = props.multiple && props.clearable && values.length > 0 && !disabled

  function show() {
    openWith(searchable ? undefined : (selectedRow() ?? available[0]?.key))
  }

  function changeQuery(next: string) {
    if (disabled) {
      return
    }

    setQuery(next)
    setHighlight(undefined)
  }

  const presentation = sheet ? ('sheet' as const) : ('popover' as const)
  const closeAndFocus = () => close(true)
  const choices = rows.map((row, index) => {
    const highlighted = row === active
    const selected = row.key === allChoices ? allSelected : selectedValues.has(row.key)

    return {
      key: row.key === allChoices ? 'all' : `option:${row.key}`,
      value: row.key === allChoices ? null : row.key,
      label: row.label,
      description: 'description' in row ? row.description : undefined,
      selected,
      highlighted,
      disabled: !!disabled || row.disabled,
      props: {
        id: rowId(index),
        ref: highlighted ? activeRow : undefined,
        type: 'button' as const,
        role: 'option' as const,
        'aria-selected': selected,
        disabled: disabled || row.disabled,
        tabIndex: -1,
        'data-active': highlighted || undefined,
        onMouseDown: (event: import('react').MouseEvent<HTMLButtonElement>) =>
          event.preventDefault(),
        onClick: () => choose(row.key),
      },
    }
  })

  return {
    id,
    open,
    show,
    close,
    query,
    changeQuery,
    values,
    summary,
    presentation,
    rows: choices,
    select: (value: string) => choose(value),
    toggleAll: () => choose(allChoices),
    allSelected,
    canClear: !!showClear,
    clear,
    labelProps: { id: id + '-label', htmlFor: id },
    summaryProps: { id: id + '-summary' },
    descriptionProps: { id: id + '-description' },
    errorProps: { id: id + '-error' },
    rootProps: {
      ref: wrapper,
      'aria-labelledby': id + '-label',
      onBlur: (event) => {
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
          if (wrapper.current && !containsFocus(wrapper.current, document.activeElement)) {
            close()
          }
        })
      },
    } satisfies import('react').JSX.IntrinsicElements['fieldset'],
    triggerProps: {
      id,
      ref: trigger,
      type: 'button' as const,
      ...(!searchable && { role: 'combobox' as const, 'aria-activedescendant': activeId }),
      'aria-haspopup': 'listbox' as const,
      'aria-expanded': open,
      'aria-controls': open ? listId : undefined,
      'aria-labelledby': id + '-label ' + id + '-summary',
      'aria-describedby': describedBy(id, description, error),
      'aria-invalid': error != null || undefined,
      tabIndex: open && searchable ? -1 : undefined,
      disabled,
      onClick: () => (open ? closeAndFocus() : show()),
      onKeyDown: (event: ControlKeyEvent) => navigate(event, false),
    },
    clearProps: {
      type: 'button' as const,
      disabled: !showClear,
      'aria-label': (props.multiple ? props.clearLabel : undefined) ?? 'Clear ' + label,
      onClick: clear,
    },
    doneProps: { type: 'button' as const, onClick: closeAndFocus },
    overlayProps: {
      onClick: (event) => {
        if (sheet && event.target === event.currentTarget) {
          close(true)
        }
      },
    } satisfies import('react').JSX.IntrinsicElements['div'],
    inputProps: {
      ref: filter,
      type: 'search' as const,
      role: 'combobox' as const,
      'aria-label': label + ': ' + searchLabel,
      'aria-autocomplete': 'list' as const,
      'aria-expanded': open,
      'aria-controls': listId,
      'aria-activedescendant': activeId,
      placeholder: searchLabel,
      value: query,
      onChange: (event: import('react').ChangeEvent<HTMLInputElement>) =>
        changeQuery(event.currentTarget.value),
      onKeyDown: (event: ControlKeyEvent) => navigate(event, true),
    },
    listProps: {
      id: listId,
      role: 'listbox' as const,
      'aria-labelledby': id + '-label',
      'aria-multiselectable': props.multiple || undefined,
    },
    hiddenInputs: props.name
      ? values.map((value) => ({ type: 'hidden' as const, name: props.name, value, disabled }))
      : [],
  }
}

/**
 * A themed single- or multiple-choice picker with optional search.
 *
 * @featured
 */
export function Select(props: SelectProps) {
  const {
    className,
    disabled,
    label,
    description,
    error,
    name,
    placeholder = 'Select an option',
    searchable,
    emptyText = 'No options',
  } = props

  const field = useSelect(props)
  const { id, open, summary } = field
  const sheet = field.presentation === 'sheet'
  function part(partName: SelectPart, ...defaults: string[]) {
    return cx(...(props.unstyled ? [] : defaults), props.classNames?.[partName])
  }

  return (
    <FieldFrame
      id={id}
      label={label}
      description={description}
      error={error}
      disabled={disabled}
      unstyled={props.unstyled}
      classNames={props.classNames}
    >
      <fieldset {...field.rootProps} className={cx(part('root', styles.select), className)}>
        <div className={part('actions', styles.selectActions)}>
          <Rounded.button
            cornerRadius={props.unstyled ? 0 : 6}
            {...field.triggerProps}
            className={part('trigger', styles.box, styles.selectTrigger)}
          >
            <span
              {...field.summaryProps}
              data-placeholder={!summary || undefined}
              className={props.classNames?.value}
            >
              {summary || placeholder}
            </span>
            {props.icon === undefined ? (
              <svg
                className={props.classNames?.icon}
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
            ) : (
              props.icon != null && (
                <span className={props.classNames?.icon} aria-hidden>
                  {props.icon}
                </span>
              )
            )}
          </Rounded.button>
          {field.canClear && !open && props.multiple && (
            <Rounded.button
              cornerRadius={props.unstyled ? 0 : 6}
              {...field.clearProps}
              className={part('clear', styles.clear)}
            >
              {props.clearIcon === undefined ? (
                <svg
                  className={props.classNames?.clearIcon}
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
              ) : (
                props.clearIcon != null && (
                  <span className={props.classNames?.clearIcon} aria-hidden>
                    {props.clearIcon}
                  </span>
                )
              )}
            </Rounded.button>
          )}
        </div>
        {open && (
          <div className={sheet ? styles.selectOverlay : undefined} {...field.overlayProps}>
            <Rounded.div
              cornerRadius={props.unstyled ? 0 : undefined}
              topCornersOnly={sheet}
              data-presentation={field.presentation}
              className={part('content', styles.selectPanel)}
            >
              {searchable && (
                <Rounded.input
                  cornerRadius={props.unstyled ? 0 : 6}
                  className={part('input', styles.box)}
                  {...field.inputProps}
                />
              )}
              <div {...field.listProps} className={part('list', styles.selectList)}>
                {field.rows.map((row) => (
                  <Rounded.button
                    cornerRadius={props.unstyled ? 0 : 6}
                    key={row.key}
                    {...row.props}
                    className={part('item', styles.option)}
                  >
                    <span className={props.classNames?.itemLabel}>{row.label}</span>
                    {row.description && (
                      <span className={part('itemDescription', styles.help)}>
                        {row.description}
                      </span>
                    )}
                  </Rounded.button>
                ))}
              </div>
              {!field.rows.length && (
                <div role="status" className={part('status', styles.help)}>
                  {emptyText}
                </div>
              )}
              {sheet && props.multiple && (
                <Rounded.button
                  cornerRadius={props.unstyled ? 0 : 6}
                  {...field.doneProps}
                  className={part('trigger', styles.box)}
                >
                  Done
                </Rounded.button>
              )}
            </Rounded.div>
          </div>
        )}
        {name && field.hiddenInputs.map((input) => <input key={input.value} {...input} />)}
      </fieldset>
    </FieldFrame>
  )
}
