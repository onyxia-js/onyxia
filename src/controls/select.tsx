import { select } from '@ui-sdk/core/select'
import { type ReactNode, useId, useRef, useState } from 'react'
import { createParts } from '../ui-sdk/index'
import styles from './controls.module.css'
import { classNames, describedBy, FieldFrame } from './editors'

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

const SelectParts = createParts(select, {
  root: 'fieldset',
  trigger: 'button',
  input: 'input',
  content: 'div',
  list: 'div',
  item: 'div',
  status: 'div',
})

/** A themed single- or multiple-choice picker with optional search. */
export function Select(props: SelectProps) {
  const generated = useId()
  const id = props.id ?? generated
  const trigger = useRef<HTMLButtonElement>(null)
  const [inner, setInner] = useState(props.defaultValue)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const value = props.value === undefined ? inner : props.value
  const values = typeof value === 'string' ? [value] : (value ?? [])
  const visible = props.options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  )

  const matches = visible
    .filter((option) => !option.disabled)
    .map((option) => option.value)

  const allSelected =
    matches.length > 0 && matches.every((key) => values.includes(key))

  // The SDK core renders ordinary options. Keep filtered bulk selection in the
  // wrapper so selected values outside the current query survive the operation.
  let bulkKey = `${id}-all`

  while (
    props.options.some((option) => option.value === bulkKey) ||
    values.includes(bulkKey)
  ) {
    bulkKey += '-'
  }

  const bulkLabel = (props.multiple && props.selectAllLabel) || 'Select all'
  const rows =
    props.multiple && props.selectAll && matches.length > 0
      ? [{ value: bulkKey, label: bulkLabel }, ...visible]
      : visible

  const summary = props.options
    .filter((option) => values.includes(option.value))
    .map((option) => option.label)
    .join(', ')

  const showClear =
    props.multiple && props.clearable && values.length > 0 && !props.disabled

  function changeMany(next: string[]) {
    if (props.multiple) {
      if (props.value === undefined) {
        setInner(next)
      }

      props.onValueChange?.(next)
    }
  }

  function onValueChange(next: string | string[] | null) {
    if (props.multiple && Array.isArray(next)) {
      if (next.includes(bulkKey)) {
        changeMany(
          allSelected
            ? values.filter((key) => !matches.includes(key))
            : [...new Set([...values, ...matches])],
        )
      } else {
        changeMany(next)
      }
    } else if (!props.multiple && typeof next === 'string') {
      if (props.value === undefined) {
        setInner(next)
      }

      props.onValueChange?.(next)
    }
  }

  return (
    <FieldFrame
      id={id}
      label={props.label}
      description={props.description}
      error={props.error}
      disabled={props.disabled}
    >
      <SelectParts.Root
        aria-labelledby={`${id}-label`}
        className={classNames(styles['ox-control-select'], props.className)}
        {...(props.multiple
          ? { multiple: true as const, value: [...values] }
          : {
              multiple: false as const,
              value: typeof value === 'string' ? value : null,
            })}
        onValueChange={onValueChange}
        open={open && !props.disabled}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) {
            setQuery('')
          }
        }}
        query={query}
        onQueryChange={setQuery}
        filter={false}
        items={rows}
        disabled={props.disabled}
        virtualFocus
      >
        <div className={styles['ox-control-select-actions']}>
          <SelectParts.Trigger
            id={id}
            ref={trigger}
            render={(triggerProps) => (
              <button
                {...triggerProps}
                role={props.searchable ? 'button' : 'combobox'}
                aria-labelledby={`${id}-label ${id}-summary`}
              />
            )}
            aria-invalid={props.error != null || undefined}
            aria-describedby={describedBy(id, props.description, props.error)}
            className={classNames(
              styles['ox-control-box'],
              styles['ox-control-select-trigger'],
            )}
            onKeyDown={(event) => {
              if (
                !open &&
                showClear &&
                (event.key === 'Backspace' || event.key === 'Delete')
              ) {
                event.preventDefault()
                changeMany([])
              }
            }}
          >
            <span id={`${id}-summary`} data-placeholder={!summary || undefined}>
              {summary || (props.placeholder ?? 'Select an option')}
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
          </SelectParts.Trigger>
          {showClear && !open && (
            <button
              type="button"
              className={styles['ox-control-clear']}
              aria-label={props.clearLabel ?? `Clear ${props.label}`}
              onClick={() => {
                trigger.current?.focus()
                changeMany([])
                setOpen(false)
              }}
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
        {props.name &&
          !props.disabled &&
          values.map((key) => (
            <input key={key} type="hidden" name={props.name} value={key} />
          ))}
        <SelectParts.Content
          alignItemWithTrigger={false}
          className={styles['ox-control-select-panel']}
        >
          {props.searchable && (
            <SelectParts.Input
              role="combobox"
              aria-label={`${props.label}: ${props.searchLabel ?? 'Filter options'}`}
              placeholder={props.searchLabel ?? 'Filter options'}
              className={styles['ox-control-box']}
            />
          )}
          <SelectParts.List
            aria-labelledby={`${id}-label`}
            className={styles['ox-control-select-list']}
          >
            {rows.map((option) => (
              <SelectParts.Item
                key={option.value}
                value={option.value}
                label={option.label}
                disabled={option.disabled}
                aria-selected={
                  option.value === bulkKey ? allSelected : undefined
                }
                className={styles['ox-control-option']}
              >
                <span>{option.label}</span>
                {option.description && (
                  <span className={styles['ox-control-help']}>
                    {option.description}
                  </span>
                )}
              </SelectParts.Item>
            ))}
          </SelectParts.List>
          {visible.length === 0 && (
            <SelectParts.Status className={styles['ox-control-help']}>
              {props.emptyText ?? 'No options'}
            </SelectParts.Status>
          )}
        </SelectParts.Content>
      </SelectParts.Root>
    </FieldFrame>
  )
}
