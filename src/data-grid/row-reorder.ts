import type { RowData } from '@tanstack/table-core'
import { arrayMove, reorderNeighbors } from '../sortable-list/geometry.ts'
import type { SortableReorder } from '../sortable-list/index.tsx'
import type { DataGridProps, GridRowSteps, GridTable } from './index.tsx'

export function getGridRowOrder<T extends RowData>(table: GridTable<T>) {
  const { sorting, grouping, columnFilters, globalFilter } = table.store.get()
  const options = table.options

  if (
    sorting.length ||
    grouping.length ||
    columnFilters.length ||
    globalFilter ||
    options.manualSorting ||
    options.manualFiltering ||
    options.manualPagination ||
    table.getIsSomeRowsPinned()
  ) {
    return
  }

  const model = table.getCoreRowModel()

  if (model.rows.length === model.flatRows.length) {
    return model
  }
}

type OnReorder<T extends RowData> = NonNullable<
  DataGridProps<T>['onRowReorder']
>

export function requestGridRowMove<T extends RowData>(
  table: GridTable<T>,
  rowId: string,
  destination: { id: string } | { offset: -1 | 1 },
  input: SortableReorder['input'],
  onReorder: OnReorder<T>,
) {
  const order = getGridRowOrder(table)
  const from = order?.rowsById[rowId]?.index

  if (from === undefined || order?.rows[from]?.id !== rowId) {
    return
  }

  const to =
    'id' in destination
      ? order.rowsById[destination.id]?.index
      : from + destination.offset

  if (to === undefined || !order.rows[to] || from === to) {
    return
  }

  onReorder(arrayMove(table.options.data, from, to), {
    id: rowId,
    from,
    to,
    input,
    ...reorderNeighbors(
      order.rows.map(({ id }) => id),
      from,
      to,
    ),
  })
}

/** Gets available manual moves for a row in the client-owned data order. */
export function getGridRowSteps<T extends RowData>(
  table: GridTable<T>,
  rowId: string,
  onReorder: OnReorder<T>,
): GridRowSteps {
  const order = getGridRowOrder(table)
  const from = order?.rowsById[rowId]?.index

  if (from === undefined || order?.rows[from]?.id !== rowId) {
    return { earlier: undefined, later: undefined }
  }

  return {
    earlier:
      from > 0
        ? () =>
            requestGridRowMove(
              table,
              rowId,
              { offset: -1 },
              'action',
              onReorder,
            )
        : undefined,
    later:
      from < order.rows.length - 1
        ? () =>
            requestGridRowMove(table, rowId, { offset: 1 }, 'action', onReorder)
        : undefined,
  }
}
