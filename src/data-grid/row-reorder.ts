import type { RowData } from '@tanstack/table-core'
import {
  arrayMove,
  findDestination,
  reorderNeighbors,
} from 'onyxia/sortable-list/geometry.js'

import type { SortableReorder } from 'onyxia/sortable-list/index.js'
import type {
  DataGridProps,
  GridRowReorderPolicy,
  GridRowSteps,
  GridTable,
} from 'onyxia/data-grid/index.js'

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

function getMoveSource<T extends RowData>(
  table: GridTable<T>,
  rowId: string,
  policy?: GridRowReorderPolicy<T>,
) {
  const order = getGridRowOrder(table)
  const row = order?.rowsById[rowId]

  if (row && order?.rows[row.index] === row && !policy?.isDisabled?.(row)) {
    return { order, row }
  }
}

type GridMoveSource<T extends RowData> = NonNullable<
  ReturnType<typeof getMoveSource<T>>
>

function stepDestination<T extends RowData>(
  source: GridMoveSource<T>,
  direction: -1 | 1,
  policy?: GridRowReorderPolicy<T>,
) {
  const { row, order } = source

  return findDestination(
    row.index + direction,
    direction,
    order.rows.length,
    (to) => policy?.canMove?.(row, row.index, to) !== false,
  )
}

export function requestGridRowMove<T extends RowData>(
  table: GridTable<T>,
  rowId: string,
  destination: { id: string } | { offset: -1 | 1 },
  input: SortableReorder['input'],
  onReorder: OnReorder<T>,
  policy?: GridRowReorderPolicy<T>,
) {
  const source = getMoveSource(table, rowId, policy)

  if (!source) {
    return
  }

  const { order, row } = source
  const from = row.index
  const to =
    'id' in destination
      ? order.rowsById[destination.id]?.index
      : stepDestination(source, destination.offset, policy)

  if (
    to === undefined ||
    !order.rows[to] ||
    from === to ||
    ('id' in destination && policy?.canMove?.(row, from, to) === false)
  ) {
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
  policy?: GridRowReorderPolicy<T>,
): GridRowSteps {
  const source = getMoveSource(table, rowId, policy)

  if (!source) {
    return { earlier: undefined, later: undefined }
  }

  return {
    earlier:
      stepDestination(source, -1, policy) !== undefined
        ? () =>
            requestGridRowMove(
              table,
              rowId,
              { offset: -1 },
              'action',
              onReorder,
              policy,
            )
        : undefined,
    later:
      stepDestination(source, 1, policy) !== undefined
        ? () =>
            requestGridRowMove(
              table,
              rowId,
              { offset: 1 },
              'action',
              onReorder,
              policy,
            )
        : undefined,
  }
}
