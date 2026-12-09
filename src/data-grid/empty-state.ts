import type { RowData } from '@tanstack/table-core'
import { getGridFilters } from './filters.ts'
import type { GridTable } from './index.tsx'

/** Explains an empty grid and exposes any recovery action without rendering UI. */
export type GridEmptyState =
  /** The dataset contains no rows. */
  | { reason: 'empty' }
  | {
      /** The active search or column filters have no matches. */
      reason: 'filtered'
      /** Clears global and column filters and returns to the first page. */
      clearFilters: () => void
    }
  | {
      /** The current page is empty while other pages may contain rows. */
      reason: 'page'
      /** Requests the first page through the pagination state callback. */
      firstPage: () => void
    }

/** Reads the empty state from a ready table, including any retained pinned rows. */
export function getGridEmptyState<T extends RowData>(
  table: GridTable<T>,
): GridEmptyState | undefined {
  if (
    table.getTopRows().length ||
    table.getCenterRows().length ||
    table.getBottomRows().length
  ) {
    return
  }

  const { pagination } = table.store.get()
  const filters = getGridFilters(table)
  const { data, manualFiltering, manualPagination, rowCount, pageCount } =
    table.options

  if (
    pagination.pageIndex > 0 &&
    (table.getPrePaginatedRowModel().rows.length ||
      (manualPagination &&
        ((rowCount == null && pageCount == null) ||
          table.getPageCount() !== 0)))
  ) {
    return { reason: 'page', firstPage: () => table.setPageIndex(0) }
  }

  if (filters.active && (manualFiltering || data.length)) {
    return { reason: 'filtered', clearFilters: filters.clear }
  }

  return { reason: 'empty' }
}
