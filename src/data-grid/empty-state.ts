import type { RowData } from '@tanstack/table-core'
import { getGridFilters } from 'onyxia/data-grid/filters.js'
import type { GridTable } from 'onyxia/data-grid/index.js'
import { getGridPagination } from 'onyxia/data-grid/pagination.js'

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
      /** Requests the latest last available page when the current page is past a known total. */
      lastPage?: () => void
    }

/** Reads the empty state from a ready table. Retained pinned rows can coexist with empty-page recovery. */
export function getGridEmptyState<T extends RowData>(
  table: GridTable<T>,
): GridEmptyState | undefined {
  if (table.getCenterRows().length) {
    return
  }

  const filters = getGridFilters(table)
  const { data, manualFiltering, manualPagination } = table.options
  const paging = getGridPagination(table)

  if (
    paging.page > 1 &&
    !table.getRowModel().rows.length &&
    (table.getPrePaginatedRowModel().rows.length ||
      (manualPagination && paging.pageCount !== 0))
  ) {
    const hasLastPage =
      paging.pageCount !== undefined &&
      paging.pageCount > 1 &&
      paging.page > paging.pageCount

    return {
      reason: 'page',
      firstPage: () => table.setPageIndex(0),
      lastPage: hasLastPage
        ? () => {
            const current = getGridPagination(table)

            if (current.pageCount && current.page > current.pageCount) {
              current.goToPage(current.pageCount)
            }
          }
        : undefined,
    }
  }

  if (table.getTopRows().length || table.getBottomRows().length) {
    return
  }

  if (filters.active && (manualFiltering || data.length)) {
    return { reason: 'filtered', clearFilters: filters.clear }
  }

  return { reason: 'empty' }
}
