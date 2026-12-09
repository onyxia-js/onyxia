import type { Header, RowData } from '@tanstack/table-core'
import { type ReactNode, useEffect, useState } from 'react'
import { getGridColumnSteps, useGridColumnHandle } from './column-handle.ts'
import { getGridColumnSort } from './column-sort.ts'
import { getGridColumnFilter } from './filters.ts'
import type {
  DataGridColumnFilter,
  GridPagination,
  GridTable,
} from './index.tsx'

import { useGridMessages } from './messages.ts'
import type { dataGridFeatures } from './model.ts'
import { getGridPagination } from './pagination.ts'

export function HeaderActions<T extends RowData>({
  header,
  table,
  filters,
  direction,
  renderFilter,
  resize,
  reorder,
}: {
  header: Header<typeof dataGridFeatures, T, unknown>
  table: GridTable<T>
  filters?: boolean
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
        <button type="button" onClick={(event) => sort.cycle(event.shiftKey)}>
          {title}
          {sort.direction ? labels.sorted(sort.direction) : ''}
        </button>
      ) : (
        title
      )}
      {filter && <ColumnFilter filter={filter} render={renderFilter} />}
      {leaf && resize && (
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

function ColumnFilter<T extends RowData>({
  filter,
  render,
}: {
  filter: DataGridColumnFilter<T>
  render?: (filter: DataGridColumnFilter<T>, defaults: ReactNode) => ReactNode
}) {
  const labels = useGridMessages()
  const { column, value, setValue } = filter

  const defaults = (
    <input
      aria-label={labels.filter(column.id)}
      value={String(value ?? '')}
      onChange={(event) => setValue(event.currentTarget.value || undefined)}
    />
  )

  return render ? render(filter, defaults) : defaults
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
  const [expanded, setExpanded] = useState(false)
  const columns = table.getAllLeafColumns().flatMap((column) => {
    const sort = getGridColumnSort(table, column.id)

    return sort ? [{ column, sort }] : []
  })

  if (!columns.length) {
    return null
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        {labels.sortColumns}
      </button>
      {expanded && (
        <div>
          {columns.map(({ column, sort }) => {
            const header = column.columnDef.header
            const label = typeof header === 'string' ? header : column.id

            return (
              <div key={column.id}>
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
                {sort.canRemove && (
                  <button
                    type="button"
                    aria-label={labels.removeColumnSort(label)}
                    disabled={!sort.direction}
                    onClick={sort.clear}
                  >
                    {labels.removeSort}
                  </button>
                )}
              </div>
            )
          })}
        </div>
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
      {table.getAllLeafColumns().map((col) => (
        <div key={col.id}>
          <span>{col.id} </span>
          {col.getCanHide() && (
            <button
              type="button"
              aria-pressed={!col.getIsVisible()}
              onClick={() => col.toggleVisibility()}
            >
              {labels.visibility(col.id, col.getIsVisible())}
            </button>
          )}
          {col.getCanGroup() && (
            <button
              type="button"
              aria-pressed={col.getIsGrouped()}
              onClick={() => col.toggleGrouping()}
            >
              {labels.groupColumn(col.id)}
            </button>
          )}
          {resize && col.getIsVisible() && (
            <ColumnSteps table={table} columnId={col.id} action="resize" />
          )}
          {reorder &&
            col.getIsVisible() &&
            !col.getIsGrouped() &&
            !col.getIsPinned() && (
              <ColumnSteps table={table} columnId={col.id} action="reorder" />
            )}
          {col.getCanPin() && (
            <>
              <button
                type="button"
                aria-pressed={col.getIsPinned() === 'start'}
                onClick={() =>
                  col.pin(col.getIsPinned() === 'start' ? false : 'start')
                }
              >
                {labels.pinColumn(
                  col.id,
                  direction === 'rtl' ? 'right' : 'left',
                )}
              </button>
              <button
                type="button"
                aria-pressed={col.getIsPinned() === 'end'}
                onClick={() =>
                  col.pin(col.getIsPinned() === 'end' ? false : 'end')
                }
              >
                {labels.pinColumn(
                  col.id,
                  direction === 'rtl' ? 'left' : 'right',
                )}
              </button>
            </>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          table.resetColumnOrder()
          table.resetColumnVisibility()
          table.resetColumnSizing()
          table.resetColumnPinning()
          table.resetGrouping()
        }}
      >
        {labels.resetColumns}
      </button>
    </div>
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

export function Pagination<T extends RowData>({
  table,
  pageSizeOptions = [10, 25, 50],
  disabled = false,
  hasNextPage,
  pageNavigation,
}: {
  table: GridTable<T>
  pageSizeOptions?: readonly number[]
  disabled?: boolean
  hasNextPage?: boolean
  pageNavigation?: boolean
}) {
  const labels = useGridMessages()
  const paging = getGridPagination(table, { disabled, hasNextPage })
  const { page, pageSize, pageCount } = paging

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
  const { page, canGoToPage, goToPage } = paging
  const [draft, setDraft] = useState<{ page: number; text: string }>()

  useEffect(() => {
    setDraft((previous) => (previous?.page === page ? previous : undefined))
  }, [page])

  const text = draft?.page === page ? draft.text : String(page)
  const destination = Number(text)
  const canJump = /^\d+$/.test(text) && canGoToPage(destination)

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
        inputMode="numeric"
        value={text}
        disabled={disabled}
        onChange={(event) =>
          setDraft({ page, text: event.currentTarget.value })
        }
        onKeyDown={(event) => {
          if (event.key !== 'Enter') {
            return
          }

          event.preventDefault()
          jump()
        }}
      />
      <button type="button" disabled={!canJump} onClick={jump}>
        {labels.goToPage}
      </button>
      <span>{labels.pageCount(pageCount)}</span>
    </>
  )
}
