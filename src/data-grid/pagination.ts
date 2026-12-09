import type { RowData } from '@tanstack/table-core'
import type {
  GridPagination,
  GridPaginationOptions,
  GridTable,
} from './index.tsx'

/** Gets pagination controls for either a known total or a cursor-backed table. */
export function getGridPagination<T extends RowData>(
  table: GridTable<T>,
  { disabled = false, hasNextPage }: GridPaginationOptions = {},
): GridPagination {
  const { pageIndex, pageSize } = table.store.get().pagination
  const {
    manualPagination,
    rowCount,
    pageCount: configuredPageCount,
  } = table.options

  const total = table.getPageCount()
  const knownTotal =
    !manualPagination || rowCount != null || configuredPageCount != null

  const pageCount =
    knownTotal && Number.isSafeInteger(total) && total >= 0 ? total : undefined

  const canPrevious = !disabled && table.getCanPreviousPage()
  const canNext =
    !disabled &&
    (pageCount === undefined || pageIndex + 1 < pageCount) &&
    (hasNextPage ?? table.getCanNextPage())

  function canGoToPage(page: number) {
    return (
      !disabled &&
      pageCount !== undefined &&
      Number.isSafeInteger(page) &&
      page >= 1 &&
      page <= pageCount &&
      page !== pageIndex + 1
    )
  }

  return {
    page: pageIndex + 1,
    pageSize,
    pageCount,
    canPrevious,
    canNext,
    canGoToPage,
    previous() {
      if (canPrevious) {
        table.setPageIndex((current) =>
          pageCount === undefined
            ? current - 1
            : Math.min(current - 1, Math.max(0, pageCount - 1)),
        )
      }
    },
    next() {
      if (canNext) {
        table.nextPage()
      }
    },
    goToPage(page) {
      if (canGoToPage(page)) {
        table.setPageIndex(page - 1)
      }
    },
    setPageSize(size) {
      if (
        !disabled &&
        Number.isSafeInteger(size) &&
        size > 0 &&
        size !== pageSize
      ) {
        table.setPageSize(size)
      }
    },
  }
}
