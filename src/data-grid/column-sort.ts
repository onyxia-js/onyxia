import type { RowData } from '@tanstack/table-core'
import type { GridTable } from './index.tsx'

/** State and actions for an app-owned column sort control. */
export interface GridColumnSort {
  /** Current direction, or false when the column is unsorted. */
  direction: 'asc' | 'desc' | false
  /** One-based priority, or zero when the column is unsorted. */
  priority: number
  /** Whether sorting options permit explicit removal. */
  canRemove: boolean
  /** Cycles the direction using TanStack's sorting and multi-sort settings. */
  cycle: (multi?: boolean) => void
  /** Sets a direction, preserving other sorts when multi-sort is permitted. */
  setDirection: (direction: 'asc' | 'desc') => void
  /** Removes this column's sort when removal is permitted. */
  clear: () => void
}

/** Gets controls for a sortable column without rendering UI. */
export function getGridColumnSort<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
): GridColumnSort | undefined {
  const column = table.getColumn(columnId)

  if (!column?.getCanSort()) {
    return
  }

  const canRemove = () =>
    (table.options.enableSortingRemoval ?? true) &&
    (table.store.get().sorting.length <= 1 ||
      (table.options.enableMultiRemove ?? true))

  return {
    direction: column.getIsSorted(),
    priority: column.getSortIndex() + 1,
    canRemove: canRemove(),
    cycle: (multi = false) => column.toggleSorting(undefined, multi),
    setDirection(direction) {
      if (column.getIsSorted() !== direction) {
        column.toggleSorting(direction === 'desc', true)
      }
    },
    clear() {
      if (canRemove() && column.getIsSorted()) {
        column.clearSorting()
      }
    },
  }
}
