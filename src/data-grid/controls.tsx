import { type Header, type RowData, filterFns } from '@tanstack/table-core'
import { Checkbox } from 'one/ui'
import {
  type KeyboardEvent,
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { gridBooleanFilter } from './boolean-filter.ts'
import { getGridColumnSteps, useGridColumnHandle } from './column-handle.ts'
import {
  getGridColumnSettings,
  resetGridColumnSettings,
} from './column-settings.ts'

import { gridDateRangeFilter, parseGridDateRange } from './date-range.ts'
import { getGridColumnSort, getGridSortControls } from './column-sort.ts'
import { getGridColumnFacets, gridFacetFilter } from './facets.ts'
import { getGridColumnFilter, type GridActiveColumnFilter } from './filters.ts'
import type {
  DataGridColumnFilter,
  GridPagination,
  GridColumnFacets,
  GridFacetValue,
  GridTable,
} from './index.tsx'

import { useGridMessages } from './messages.ts'
import type { dataGridFeatures } from './model.ts'

export const ColumnFilterDraftContext = createContext<
  | {
      resetKey: object
      setPending: (id: string, pending: boolean) => void
    }
  | undefined
>(undefined)

export function HeaderActions<T extends RowData>({
  header,
  table,
  filters,
  facetCounts,
  direction,
  renderFilter,
  resize,
  reorder,
}: {
  header: Header<typeof dataGridFeatures, T, unknown>
  table: GridTable<T>
  filters?: boolean
  facetCounts?: ReadonlyMap<GridFacetValue, number>
  direction: 'ltr' | 'rtl'
  renderFilter?: (
    filter: DataGridColumnFilter<T>,
    defaults: ReactNode,
  ) => ReactNode
  resize?: boolean
  reorder?: boolean
}) {
  const labels = useGridMessages()
  const column = header.column
  const Template = column.columnDef.header
  const title =
    typeof Template === 'function' ? (
      <Template {...header.getContext()} />
    ) : (
      (Template ?? column.id)
    )

  const leaf = column.columns.length === 0
  const filter =
    leaf && (filters || renderFilter)
      ? getGridColumnFilter(table, column.id)
      : undefined

  const sort = getGridColumnSort(table, column.id)

  return (
    <>
      {sort ? (
        <button type="button" onClick={sort.toggleFromEvent}>
          {title}
          {sort.labelSuffix(labels)}
        </button>
      ) : (
        title
      )}
      {filter && (
        <ColumnFilter
          filter={filter}
          facetCounts={facetCounts}
          render={renderFilter}
        />
      )}
      {leaf && resize && column.getCanResize() && (
        <ColumnHandle
          table={table}
          columnId={column.id}
          direction={direction}
          action="resize"
        />
      )}
      {leaf && reorder && !column.getIsPinned() && !column.getIsGrouped() && (
        <ColumnHandle
          table={table}
          columnId={column.id}
          direction={direction}
          action="reorder"
        />
      )}
    </>
  )
}

export function ActiveColumnFilter<T extends RowData>({
  filter,
  table,
  onClear,
}: {
  filter: GridActiveColumnFilter
  table: GridTable<T>
  onClear: (button: Element, clear: () => void) => void
}) {
  const labels = useGridMessages()
  const valueId = useId()
  const { columnId, label, value, clear } = filter
  const column = table.getColumn(columnId)
  const filterFn = column?.getFilterFn()
  const isRange =
    Object.is(filterFn, filterFns.inNumberRange) ||
    Object.is(filterFn, gridDateRangeFilter)

  function formatPrimitive(item: unknown) {
    if (item === null || item === '') {
      return labels.blankFilterValue
    }

    if (
      typeof item === 'string' ||
      typeof item === 'number' ||
      typeof item === 'boolean'
    ) {
      return String(item)
    }

    return undefined
  }

  let text: string | undefined

  if (isRange && Array.isArray(value)) {
    const [min, max] = value
    const lower = min == null || min === '' ? undefined : formatPrimitive(min)
    const upper = max == null || max === '' ? undefined : formatPrimitive(max)

    if (lower !== undefined || upper !== undefined) {
      text = labels.activeFilterRange(lower, upper)
    }
  } else if (Array.isArray(value)) {
    const values = value
      .map(formatPrimitive)
      .filter((item) => item !== undefined)

    if (values.length) {
      text = labels.activeFilterValues(values)
    }
  } else {
    text =
      Object.is(filterFn, gridBooleanFilter) && typeof value === 'boolean'
        ? labels.booleanFilterValue(value)
        : formatPrimitive(value)
  }

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <button
        type="button"
        aria-describedby={text ? valueId : undefined}
        onClick={(event) => onClear(event.currentTarget, clear)}
      >
        {labels.clearColumnFilter(label)}
      </button>
      {text && <span id={valueId}>{text}</span>}
    </span>
  )
}

function ColumnFilter<T extends RowData>({
  filter,
  facetCounts,
  render,
}: {
  filter: DataGridColumnFilter<T>
  facetCounts?: ReadonlyMap<GridFacetValue, number>
  render?: (filter: DataGridColumnFilter<T>, defaults: ReactNode) => ReactNode
}) {
  const labels = useGridMessages()
  const { column, value, setValue } = filter

  const filterFn = column.getFilterFn()
  const dateRange = Object.is(filterFn, gridDateRangeFilter)
  let defaults: ReactNode

  if (Object.is(filterFn, gridFacetFilter)) {
    defaults = <FacetFilter filter={filter} counts={facetCounts} />
  } else if (dateRange || Object.is(filterFn, filterFns.inNumberRange)) {
    defaults = (
      <RangeFilter
        column={column.id}
        value={value}
        setValue={setValue}
        dateRange={dateRange}
      />
    )
  } else if (Object.is(filterFn, gridBooleanFilter)) {
    defaults = (
      <select
        aria-label={labels.filter(column.id)}
        value={typeof value === 'boolean' ? String(value) : ''}
        onChange={(event) => {
          const selected = event.currentTarget.value

          setValue(selected === '' ? undefined : selected === 'true')
        }}
      >
        <option value="">{labels.booleanFilterAny}</option>
        <option value="true">{labels.booleanFilterValue(true)}</option>
        <option value="false">{labels.booleanFilterValue(false)}</option>
      </select>
    )
  } else {
    defaults = (
      <input
        aria-label={labels.filter(column.id)}
        value={String(value ?? '')}
        onChange={(event) => setValue(event.currentTarget.value || undefined)}
      />
    )
  }

  return render ? render(filter, defaults) : defaults
}

function RangeFilter({
  column,
  value,
  setValue,
  dateRange,
}: {
  column: string
  value: unknown
  setValue: (value: unknown) => void
  dateRange: boolean
}) {
  const labels = useGridMessages()
  const errorId = useId()
  const { resetKey, setPending } = useContext(ColumnFilterDraftContext) ?? {}
  const min = Array.isArray(value) ? String(value[0] ?? '') : ''
  const max = Array.isArray(value) ? String(value[1] ?? '') : ''
  const [draft, setDraft] = useState<{
    resetKey: object | undefined
    baseMin: string
    baseMax: string
    min: string
    max: string
  }>()

  useEffect(() => {
    setDraft((previous) =>
      previous?.baseMin === min &&
      previous.baseMax === max &&
      previous.resetKey === resetKey
        ? previous
        : undefined,
    )
  }, [min, max, resetKey])

  const current =
    draft?.baseMin === min &&
    draft.baseMax === max &&
    draft.resetKey === resetKey
      ? draft
      : undefined

  const minText = current?.min ?? min
  const maxText = current?.max ?? max
  const range = dateRange
    ? parseGridDateRange(minText, maxText)
    : parseNumberRange(minText, maxText)

  const invalid = range === undefined
  const changed = minText !== min || maxText !== max

  useLayoutEffect(() => {
    if (!changed || !setPending) {
      return
    }

    setPending(errorId, true)
    return () => setPending(errorId, false)
  }, [changed, errorId, setPending])

  function apply() {
    if (!changed || !range) {
      return
    }

    setValue(range[0] === null && range[1] === null ? undefined : range)
    setDraft(undefined)
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.defaultPrevented || event.nativeEvent.isComposing) {
      return
    }

    if (event.key === 'Escape' && current) {
      event.preventDefault()
      setDraft(undefined)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      apply()
    }
  }

  return (
    <fieldset
      aria-label={labels.filter(column)}
      style={{ margin: 0, minWidth: 0, border: 0, padding: 0 }}
    >
      <input
        aria-label={
          dateRange
            ? labels.filterStartDate(column)
            : labels.filterMinimum(column)
        }
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        inputMode={dateRange ? undefined : 'decimal'}
        placeholder={dateRange ? labels.dateFilterFormat : undefined}
        value={minText}
        style={{ width: '100%', boxSizing: 'border-box' }}
        onChange={(event) =>
          setDraft({
            resetKey,
            baseMin: min,
            baseMax: max,
            min: event.currentTarget.value,
            max: maxText,
          })
        }
        onKeyDown={onKeyDown}
      />
      <input
        aria-label={
          dateRange
            ? labels.filterEndDate(column)
            : labels.filterMaximum(column)
        }
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        inputMode={dateRange ? undefined : 'decimal'}
        placeholder={dateRange ? labels.dateFilterFormat : undefined}
        value={maxText}
        style={{ width: '100%', boxSizing: 'border-box' }}
        onChange={(event) =>
          setDraft({
            resetKey,
            baseMin: min,
            baseMax: max,
            min: minText,
            max: event.currentTarget.value,
          })
        }
        onKeyDown={onKeyDown}
      />
      <button type="button" disabled={!changed || invalid} onClick={apply}>
        {labels.applyFilter(column)}
      </button>
      {invalid && (
        <span id={errorId} role="status">
          {dateRange ? labels.invalidDateRange : labels.invalidNumberRange}
        </span>
      )}
    </fieldset>
  )
}

function parseNumberRange(start: string, end: string) {
  const lower = start.trim() ? Number(start) : null
  const upper = end.trim() ? Number(end) : null

  if (
    (lower !== null && !Number.isFinite(lower)) ||
    (upper !== null && !Number.isFinite(upper)) ||
    (lower !== null && upper !== null && lower > upper)
  ) {
    return
  }

  return [lower, upper] as const
}

function useGridDisclosure() {
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  function dismiss(event: KeyboardEvent) {
    if (open && event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault()
      setOpen(false)
      buttonRef.current?.focus({ preventScroll: true })
    }
  }

  return {
    open,
    trigger: {
      ref: buttonRef,
      'aria-expanded': open,
      'aria-controls': open ? id : undefined,
      onClick: () => setOpen((current) => !current),
      onKeyDown: dismiss,
    },
    panel: { id, onKeyDown: dismiss },
  }
}

function FacetFilter<T extends RowData>({
  filter,
  counts,
}: {
  filter: DataGridColumnFilter<T>
  counts?: ReadonlyMap<GridFacetValue, number>
}) {
  const labels = useGridMessages()
  const { open, trigger, panel } = useGridDisclosure()
  const facets = open ? getGridColumnFacets(filter, counts) : undefined
  const label = labels.filter(filter.column.id)

  return (
    <>
      <button type="button" {...trigger}>
        {label}
      </button>
      {facets && (
        <FacetChoices
          facets={facets}
          panel={panel}
          label={label}
          column={filter.column.id}
        />
      )}
    </>
  )
}

function FacetChoices({
  facets,
  panel,
  label,
  column,
}: {
  facets: GridColumnFacets
  panel: ReturnType<typeof useGridDisclosure>['panel']
  label: string
  column: string
}) {
  const labels = useGridMessages()
  const [query, setQuery] = useState('')
  const choices = facets.search(query, ({ value, count }) =>
    labels.facetChoice(value, count),
  )

  return (
    <fieldset {...panel} aria-label={label} style={{ margin: 0, minWidth: 0 }}>
      {(facets.options.length >= 12 || query.length > 0) && (
        <input
          type="text"
          aria-label={labels.searchFacetChoices(column)}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          style={{ width: '100%', boxSizing: 'border-box' }}
        />
      )}
      {query.trim() && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          <button
            type="button"
            disabled={choices.every(({ selected }) => selected)}
            onClick={() =>
              facets.setSelectedMany(
                choices.map(({ value }) => value),
                true,
              )
            }
          >
            {labels.selectMatchingFacetChoices}
          </button>
          <button
            type="button"
            disabled={choices.every(({ selected }) => !selected)}
            onClick={() =>
              facets.setSelectedMany(
                choices.map(({ value }) => value),
                false,
              )
            }
          >
            {labels.clearMatchingFacetChoices}
          </button>
        </div>
      )}
      <div style={{ maxHeight: 144, overflowY: 'auto' }}>
        {choices.map(({ value, count, selected }, index) => {
          const choice = labels.facetChoice(value, count)
          const choiceId = `${panel.id}-${index}`

          return (
            <label
              key={`${typeof value}:${String(value)}`}
              htmlFor={choiceId}
              style={{ display: 'block' }}
            >
              <Checkbox.Root
                id={choiceId}
                aria-label={choice}
                checked={selected}
                onCheckedChange={(checked) =>
                  facets.setSelected(value, checked)
                }
              />
              <span>{choice}</span>
            </label>
          )
        })}
        {choices.length === 0 && (
          <span role="status">{labels.noFacetChoices}</span>
        )}
      </div>
    </fieldset>
  )
}

function ColumnHandle<T extends RowData>({
  table,
  columnId,
  direction,
  action,
}: {
  table: GridTable<T>
  columnId: string
  direction: 'ltr' | 'rtl'
  action: 'resize' | 'reorder'
}) {
  const bindings = useGridColumnHandle(table, columnId, action, direction)

  return (
    <button type="button" {...bindings}>
      {bindings['aria-label']}
    </button>
  )
}

export function SortSettings<T extends RowData>({
  table,
}: {
  table: GridTable<T>
}) {
  const labels = useGridMessages()
  const { open, trigger, panel } = useGridDisclosure()
  const { columns, multipleSorts } = getGridSortControls(table)

  if (!columns.length) {
    return null
  }

  return (
    <div>
      <button type="button" {...trigger}>
        {labels.sortColumns}
      </button>
      {open && (
        <fieldset
          {...panel}
          aria-label={labels.sortColumns}
          style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }}
        >
          {columns.map(({ columnId, label, sort }) => (
            <div key={columnId}>
              <span>
                {label}
                {sort.direction ? labels.sortPriority(sort.priority) : ''}
              </span>{' '}
              <button
                type="button"
                aria-label={labels.sortColumn(label, 'asc')}
                aria-pressed={sort.direction === 'asc'}
                onClick={() => sort.setDirection('asc')}
              >
                {labels.sortDirection('asc')}
              </button>
              <button
                type="button"
                aria-label={labels.sortColumn(label, 'desc')}
                aria-pressed={sort.direction === 'desc'}
                onClick={() => sort.setDirection('desc')}
              >
                {labels.sortDirection('desc')}
              </button>
              {sort.direction && multipleSorts && (
                <>
                  <button
                    type="button"
                    aria-label={labels.moveColumnSort(label, 'earlier')}
                    aria-disabled={!sort.earlier}
                    onClick={sort.earlier}
                  >
                    {labels.sortPriorityStep('earlier')}
                  </button>
                  <button
                    type="button"
                    aria-label={labels.moveColumnSort(label, 'later')}
                    aria-disabled={!sort.later}
                    onClick={sort.later}
                  >
                    {labels.sortPriorityStep('later')}
                  </button>
                </>
              )}
              {sort.canRemove && (
                <button
                  type="button"
                  aria-label={labels.removeColumnSort(label)}
                  aria-disabled={!sort.direction}
                  onClick={sort.direction ? sort.clear : undefined}
                >
                  {labels.removeSort}
                </button>
              )}
            </div>
          ))}
        </fieldset>
      )}
    </div>
  )
}

export function ColumnSettings<T extends RowData>({
  table,
  direction,
  resize,
  reorder,
}: {
  table: GridTable<T>
  direction: 'ltr' | 'rtl'
  resize?: boolean
  reorder?: boolean
}) {
  const labels = useGridMessages()

  return (
    <div>
      {table.getAllLeafColumns().map((column) => {
        const { id } = column
        const settings = getGridColumnSettings(table, id)

        if (!settings) {
          return null
        }

        const {
          visible,
          grouped,
          pinned,
          setVisible,
          toggleGrouping,
          setPinned,
          resetWidth,
          setWidth,
          width,
        } = settings

        return (
          <div key={id}>
            <span>{id} </span>
            {setVisible && (
              <button
                type="button"
                aria-pressed={!visible}
                onClick={() => setVisible(!visible)}
              >
                {labels.visibility(id, visible)}
              </button>
            )}
            {toggleGrouping && (
              <button
                type="button"
                aria-pressed={grouped}
                onClick={toggleGrouping}
              >
                {labels.groupColumn(id)}
              </button>
            )}
            {resize && visible && setWidth && (
              <>
                <ColumnSteps table={table} columnId={id} action="resize" />
                <ColumnWidth columnId={id} width={width} setWidth={setWidth} />
                <button
                  type="button"
                  aria-disabled={!resetWidth}
                  onClick={resetWidth}
                >
                  {labels.resetColumnWidth(id)}
                </button>
              </>
            )}
            {reorder && visible && !grouped && !pinned && (
              <ColumnSteps table={table} columnId={id} action="reorder" />
            )}
            {setPinned && (
              <>
                <button
                  type="button"
                  aria-pressed={pinned === 'start'}
                  onClick={() =>
                    setPinned(pinned === 'start' ? false : 'start')
                  }
                >
                  {labels.pinColumn(id, direction === 'rtl' ? 'right' : 'left')}
                </button>
                <button
                  type="button"
                  aria-pressed={pinned === 'end'}
                  onClick={() => setPinned(pinned === 'end' ? false : 'end')}
                >
                  {labels.pinColumn(id, direction === 'rtl' ? 'left' : 'right')}
                </button>
              </>
            )}
          </div>
        )
      })}
      <button type="button" onClick={() => resetGridColumnSettings(table)}>
        {labels.resetColumns}
      </button>
    </div>
  )
}

function ColumnWidth({
  columnId,
  width,
  setWidth,
}: {
  columnId: string
  width: number
  setWidth: (width: number) => void
}) {
  const labels = useGridMessages()
  const [draft, setDraft] = useState<{ width: number; text: string }>()

  useEffect(() => {
    setDraft((previous) => (previous?.width === width ? previous : undefined))
  }, [width])

  const pending = draft?.width === width ? draft.text : undefined
  const proposed = pending?.trim() ? Number(pending) : NaN
  const canApply = Number.isFinite(proposed)

  function apply() {
    if (canApply) {
      setWidth(proposed)
      setDraft(undefined)
    }
  }

  return (
    <span style={{ display: 'inline-flex' }}>
      <input
        aria-label={labels.columnWidth(columnId)}
        inputMode="decimal"
        value={pending ?? String(width)}
        onChange={(event) =>
          setDraft({ width, text: event.currentTarget.value })
        }
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            apply()
          } else if (event.key === 'Escape' && pending !== undefined) {
            event.preventDefault()
            setDraft(undefined)
          }
        }}
        style={{ width: 64 }}
      />
      <button type="button" aria-disabled={!canApply} onClick={apply}>
        {labels.applyColumnWidth(columnId)}
      </button>
    </span>
  )
}

function ColumnSteps<T extends RowData>({
  table,
  columnId,
  action,
}: {
  table: GridTable<T>
  columnId: string
  action: 'resize' | 'reorder'
}) {
  const labels = useGridMessages()
  const { decrease, increase } = getGridColumnSteps(table, columnId, action)
  const width = table.getColumn(columnId)?.getSize() ?? 0

  return (
    <>
      <button
        type="button"
        disabled={!decrease}
        aria-label={labels.columnStepLabel(columnId, action, false, width)}
        onClick={decrease}
      >
        {labels.columnStep(action, false)}
      </button>
      <button
        type="button"
        disabled={!increase}
        aria-label={labels.columnStepLabel(columnId, action, true, width)}
        onClick={increase}
      >
        {labels.columnStep(action, true)}
      </button>
    </>
  )
}

export function Pagination({
  paging,
  pageSizeOptions = [10, 25, 50],
  pageNavigation,
}: {
  paging: GridPagination
  pageSizeOptions?: readonly number[]
  pageNavigation?: boolean
}) {
  const labels = useGridMessages()
  const { page, pageSize, pageCount, disabled } = paging

  const sizes = [
    ...new Set([
      ...pageSizeOptions.filter(
        (size) => Number.isSafeInteger(size) && size > 0,
      ),
      pageSize,
    ]),
  ].sort((a, b) => a - b)

  return (
    <div>
      <button
        type="button"
        onClick={paging.previous}
        disabled={!paging.canPrevious}
      >
        {labels.previousPage}
      </button>
      <span role="status" data-testid="data-grid-page">
        {labels.page(page)}
      </span>
      <button type="button" onClick={paging.next} disabled={!paging.canNext}>
        {labels.nextPage}
      </button>
      {pageNavigation && pageCount !== undefined && pageCount > 1 && (
        <PageNavigation
          paging={paging}
          pageCount={pageCount}
          disabled={disabled}
        />
      )}
      <select
        aria-label={labels.rowsPerPage}
        disabled={disabled}
        value={pageSize}
        onChange={(event) =>
          paging.setPageSize(Number(event.currentTarget.value))
        }
      >
        {sizes.map((size) => (
          <option key={size} value={size}>
            {labels.pageSize(size)}
          </option>
        ))}
      </select>
    </div>
  )
}

function PageNavigation({
  paging,
  pageCount,
  disabled,
}: {
  paging: GridPagination
  pageCount: number
  disabled: boolean
}) {
  const labels = useGridMessages()
  const { page, pageSize, canGoToPage, goToPage } = paging
  const descriptionId = useId()
  const [draft, setDraft] = useState<{
    page: number
    pageSize: number
    text: string
  }>()

  useEffect(() => {
    setDraft((previous) =>
      previous?.page === page && previous.pageSize === pageSize
        ? previous
        : undefined,
    )
  }, [page, pageSize])

  const currentDraft =
    draft?.page === page && draft.pageSize === pageSize ? draft : undefined

  const text = currentDraft?.text ?? String(page)
  const destination = Number(text)
  const inRange =
    /^\d+$/.test(text) && destination >= 1 && destination <= pageCount

  const invalid = Boolean(currentDraft && text && !inRange)
  const canJump = inRange && canGoToPage(destination)

  function jump() {
    if (canJump) {
      goToPage(destination)
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={!canGoToPage(1)}
        onClick={() => goToPage(1)}
      >
        {labels.firstPage}
      </button>
      <button
        type="button"
        disabled={!canGoToPage(pageCount)}
        onClick={() => goToPage(pageCount)}
      >
        {labels.lastPage}
      </button>
      <input
        aria-label={labels.jumpToPage}
        aria-describedby={descriptionId}
        aria-invalid={invalid || undefined}
        inputMode="numeric"
        value={text}
        disabled={disabled}
        onChange={(event) =>
          setDraft({ page, pageSize, text: event.currentTarget.value })
        }
        onKeyDown={(event) => {
          if (event.defaultPrevented || event.nativeEvent.isComposing) {
            return
          }

          if (event.key === 'Escape' && currentDraft) {
            event.preventDefault()
            setDraft(undefined)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            jump()
          }
        }}
      />
      <button type="button" disabled={!canJump} onClick={jump}>
        {labels.goToPage}
      </button>
      <span id={descriptionId} role="status" data-testid="data-grid-page-range">
        {invalid ? labels.invalidPage(pageCount) : labels.pageCount(pageCount)}
      </span>
    </>
  )
}
