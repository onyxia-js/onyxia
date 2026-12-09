import type { RowData } from '@tanstack/table-core'
import { arrayMove, reorderNeighbors } from '../sortable-list/geometry.ts'
import type { DataGridProps, GridRowSteps, GridTable } from './index.tsx'

/** Gets available manual moves for a row in the client-owned data order. */
export function getGridRowSteps<T extends RowData>(
  table: GridTable<T>,
  rowId: string,
  onReorder: NonNullable<DataGridProps<T>['onRowReorder']>,
): GridRowSteps {
  function getOrder() {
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

    const { rows, flatRows, rowsById } = table.getCoreRowModel()
    const row = rowsById[rowId]

    if (rows.length === flatRows.length && row && rows[row.index] === row) {
      return { rows, from: row.index, data: options.data }
    }
  }

  function move(offset: -1 | 1) {
    const order = getOrder()

    if (!order) {
      return
    }

    const { rows, from, data } = order
    const to = from + offset

    if (to >= 0 && to < rows.length) {
      onReorder(arrayMove(data, from, to), {
        id: rowId,
        from,
        to,
        input: 'action',
        ...reorderNeighbors(
          rows.map(({ id }) => id),
          from,
          to,
        ),
      })
    }
  }

  const order = getOrder()

  return {
    earlier: order && order.from > 0 ? () => move(-1) : undefined,
    later:
      order && order.from < order.rows.length - 1 ? () => move(1) : undefined,
  }
}
