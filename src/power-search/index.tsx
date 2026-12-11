import { type ReactNode, useId, useRef, useState } from 'react'
import { SearchInput, Select } from 'onyxia/controls/index.js'
import { cx } from 'onyxia/cx/index.js'
import { initialOperand, OperandEditor, validOperand } from 'onyxia/power-search/editor.js'
import styles from './power-search.module.css'
import {
  type PowerSearchChange,
  type PowerSearchConfig,
  type PowerSearchField,
  type PowerSearchFilter,
  type PowerSearchOperator,
  type PowerSearchValue,
  rangeOf,
} from 'onyxia/power-search/types.js'

export type {
  PowerSearchChange,
  PowerSearchConfig,
  PowerSearchEditorContext,
  PowerSearchField,
  PowerSearchFilter,
  PowerSearchOperator,
  PowerSearchValue,
} from 'onyxia/power-search/types.js'

export { createPowerSearchConfig } from 'onyxia/power-search/types.js'

/** Controlled structured filters and an optional free-text search field. */
export type PowerSearchProps = {
  /** Label for the filter group. Defaults to "Search filters". */
  label?: string
  /** Available fields and operators. */
  config: PowerSearchConfig
  /** Committed filters in display order. */
  filters: readonly PowerSearchFilter[]
  /** Receives the full filter list and the change that produced it. */
  onChange: (
    filters: readonly PowerSearchFilter[],
    change: PowerSearchChange,
  ) => void
  /** Shows and controls an optional free-text input. */
  query?: string
  /** Receives changes to the free-text search. */
  onQueryChange?: (query: string) => void
  /** Accessible name of the optional free-text input. */
  queryLabel?: string
  /** Match count shown and announced below the filters. */
  resultCount?: number
  /** Prevents user changes to the search and filters. */
  disabled?: boolean
  /** Extra CSS class on the outer search group. */
  className?: string
  /** Replaces a filter token's visible content. */
  renderFilter?: (filter: PowerSearchFilter, text: string) => ReactNode
}

type DraftData = {
  id?: string
  field: string
  operator: string
  value: PowerSearchValue
}

type Draft = DraftData & { revision: number }

function selection(field: PowerSearchField): DraftData | undefined {
  const operator =
    field.operators.find((item) => item.key === field.defaultOperator) ??
    field.operators[0]

  return operator
    ? {
        field: field.key,
        operator: operator.key,
        value: initialOperand(operator),
      }
    : undefined
}

function formatOperand(
  value: PowerSearchValue,
  operator?: PowerSearchOperator,
): string {
  if (operator?.formatValue) {
    return operator.formatValue(value)
  }

  if (value === null) {
    return ''
  }

  if (operator?.kind === 'choice') {
    const label = (key: PowerSearchValue) =>
      operator.options.find((option) => option.value === key)?.label ??
      String(key)

    return Array.isArray(value) ? value.map(label).join(', ') : label(value)
  }

  const range = rangeOf(value)

  if (range) {
    return `${range.start} – ${range.end}`
  }

  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

/**
 * Composes, edits, and removes structured search filters.
 *
 * @featured
 */
export function PowerSearch({
  label = 'Search filters',
  config,
  filters,
  onChange,
  query,
  onQueryChange,
  queryLabel = 'Search text',
  resultCount,
  disabled,
  className,
  renderFilter,
}: PowerSearchProps) {
  const [draft, setDraft] = useState<Draft>()
  const prefix = useId()
  const counter = useRef(0)
  const revision = useRef(0)
  const field = config.fields.find((entry) => entry.key === draft?.field)
  const operator = field?.operators.find(
    (entry) => entry.key === draft?.operator,
  )

  const edited =
    draft?.id === undefined
      ? undefined
      : filters.find((filter) => filter.id === draft.id)

  const editable =
    draft?.id === undefined || Boolean(edited && !edited.readOnly)

  function start(next: DraftData | undefined) {
    setDraft(next ? { ...next, revision: revision.current++ } : undefined)
  }

  function apply() {
    if (
      disabled ||
      !draft ||
      !operator ||
      !editable ||
      !validOperand(operator, draft.value)
    ) {
      return
    }

    let id = draft.id

    if (id === undefined) {
      do {
        id = `${prefix}-${counter.current++}`
      } while (filters.some((filter) => filter.id === id))
    }

    const filter: PowerSearchFilter = {
      id,
      field: draft.field,
      operator: draft.operator,
      value: draft.value,
    }

    onChange(
      draft.id === undefined
        ? [...filters, filter]
        : filters.map((entry) => (entry.id === id ? filter : entry)),
      {
        type: draft.id === undefined ? 'add' : 'edit',
        filter,
      },
    )

    setDraft(undefined)
  }

  return (
    <fieldset disabled={disabled} className={cx(styles.search, className)}>
      <legend>{label}</legend>
      {(query !== undefined || onQueryChange) && (
        <SearchInput
          label={queryLabel}
          value={query}
          onValueChange={onQueryChange}
          disabled={disabled}
          clearable
        />
      )}
      {filters.length > 0 && (
        <ul className={styles.tokens}>
          {filters.map((filter) => {
            const field = config.fields.find(
              (entry) => entry.key === filter.field,
            )

            const operator = field?.operators.find(
              (entry) => entry.key === filter.operator,
            )

            const text = [
              field?.label ?? filter.field,
              operator?.label ?? filter.operator,
              formatOperand(filter.value, operator),
            ]
              .filter(Boolean)
              .join(' ')

            const content = renderFilter ? renderFilter(filter, text) : text

            return (
              <li className={styles.token} key={filter.id}>
                {filter.readOnly || !operator ? (
                  <span>{content}</span>
                ) : (
                  <button
                    type="button"
                    aria-label={`Edit ${text}`}
                    disabled={disabled}
                    onClick={() => start(filter)}
                  >
                    {content}
                  </button>
                )}
                {!filter.readOnly && (
                  <button
                    type="button"
                    aria-label={`Remove ${text}`}
                    disabled={disabled}
                    onClick={() => {
                      onChange(
                        filters.filter((entry) => entry.id !== filter.id),
                        { type: 'remove', filter },
                      )

                      if (draft?.id === filter.id) {
                        setDraft(undefined)
                      }
                    }}
                  >
                    Remove
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <Select
        label="Add filter"
        placeholder="Choose a field"
        searchable
        value={null}
        disabled={disabled}
        options={config.fields.map((entry) => ({
          value: entry.key,
          label: entry.label,
          description: entry.description,
          disabled: entry.operators.length === 0,
        }))}
        onValueChange={(key) => {
          const next = config.fields.find((entry) => entry.key === key)

          if (next) {
            start(selection(next))
          }
        }}
      />
      {draft && field && operator && editable && (
        <fieldset
          aria-label={`Edit ${field.label} filter`}
          className={styles.editor}
        >
          <Select
            label={`${field.label} operator`}
            options={field.operators.map((entry) => ({
              value: entry.key,
              label: entry.label,
            }))}
            value={operator.key}
            onValueChange={(key) => {
              const next = field.operators.find((entry) => entry.key === key)

              if (next && next.key !== operator.key) {
                start({
                  ...draft,
                  operator: key,
                  value: initialOperand(next),
                })
              }
            }}
          />
          <OperandEditor
            key={draft.revision}
            operator={operator}
            value={draft.value}
            setValue={(value) => {
              // A custom editor can finish after a different editor has opened.
              setDraft((current) =>
                current?.revision === draft.revision
                  ? { ...current, value }
                  : current,
              )
            }}
          />
          <div className={styles.actions}>
            <button
              type="button"
              onClick={apply}
              disabled={disabled || !validOperand(operator, draft.value)}
            >
              Apply filter
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setDraft(undefined)}
            >
              Cancel
            </button>
          </div>
        </fieldset>
      )}
      <div className={styles.actions}>
        {filters.some((filter) => !filter.readOnly) && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onChange(
                filters.filter((filter) => filter.readOnly),
                { type: 'clear' },
              )

              setDraft(undefined)
            }}
          >
            Clear filters
          </button>
        )}
        {resultCount !== undefined && (
          <span role="status">
            {resultCount} {resultCount === 1 ? 'result' : 'results'}
          </span>
        )}
      </div>
    </fieldset>
  )
}
