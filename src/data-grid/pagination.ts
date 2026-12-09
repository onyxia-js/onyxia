import type { RowData } from '@tanstack/table-core'
import type {
  GridPagination,
  GridPaginationOptions,
  GridTable,
} from './index.tsx'

function readPagination<T extends RowData>(
  table: GridTable<T>,
  { disabled = false, hasNextPage }: GridPaginationOptions,
) {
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
    pageIndex,
    pageSize,
    pageCount,
    disabled,
    canPrevious,
    canNext,
    canGoToPage,
  }
}

/** Gets pagination controls for either a known total or a cursor-backed table. */
export function getGridPagination<T extends RowData>(
  table: GridTable<T>,
  options: GridPaginationOptions = {},
): GridPagination {
  const { pageIndex, ...snapshot } = readPagination(table, options)
  const read = () => readPagination(table, options)

  return {
    ...snapshot,
    page: pageIndex + 1,
    previous() {
      const { canPrevious, pageCount } = read()

      if (canPrevious) {
        table.setPageIndex((current) =>
          pageCount === undefined
            ? current - 1
            : Math.min(current - 1, Math.max(0, pageCount - 1)),
        )
      }
    },
    next() {
      const current = read()

      if (!current.canNext) {
        return
      }

      const pageScoped =
        current.pageCount === undefined || options.hasNextPage !== undefined

      if (
        pageScoped &&
        (current.pageIndex !== pageIndex ||
          current.pageSize !== snapshot.pageSize)
      ) {
        return
      }

      table.setPageIndex((index) => {
        if (pageScoped && index !== pageIndex) {
          return index
        }

        return current.pageCount === undefined || index + 1 < current.pageCount
          ? index + 1
          : index
      })
    },
    goToPage(page) {
      if (read().canGoToPage(page)) {
        table.setPageIndex(page - 1)
      }
    },
    setPageSize(size) {
      if (
        !options.disabled &&
        Number.isSafeInteger(size) &&
        size > 0 &&
        size !== read().pageSize
      ) {
        table.setPageSize(size)
      }
    },
  }
}

/**
 * Finds the one-based page of a row in the current client-side results.
 * Displayed pins are on the current page. Filtered or collapsed rows and server
 * pagination return undefined.
 */
export function getGridRowPage<T extends RowData>(
  table: GridTable<T>,
  rowId: string,
): number | undefined {
  const { pageIndex, pageSize } = table.store.get().pagination

  if (
    table.options.manualPagination ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1
  ) {
    return
  }

  if (
    table.getTopRows().some((row) => row.id === rowId) ||
    table.getBottomRows().some((row) => row.id === rowId)
  ) {
    return pageIndex + 1
  }

  const { rows } = table.getPrePaginatedRowModel()

  function containsExpandedRow(row: (typeof rows)[number]): boolean {
    return (
      row.id === rowId ||
      (row.getIsExpanded() && row.subRows.some(containsExpandedRow))
    )
  }

  const index =
    table.options.paginateExpandedRows === false
      ? rows.findIndex(containsExpandedRow)
      : rows.findIndex((row) => row.id === rowId)

  return index < 0 ? undefined : Math.floor(index / pageSize) + 1
}

// Client pages can count roots for pagination while displaying their open descendants.
export function getExpandedGridPageRange<T extends RowData>(
  table: GridTable<T>,
  rootOffset: number,
) {
  const { rows } = table.getPrePaginatedRowModel()

  function displayedSize(row: (typeof rows)[number]): number {
    return row.getIsExpanded()
      ? 1 + row.subRows.reduce((size, child) => size + displayedSize(child), 0)
      : 1
  }

  let offset = 0
  let count = 0

  for (const [index, row] of rows.entries()) {
    count += displayedSize(row)

    if (index + 1 === rootOffset) {
      offset = count
    }
  }

  return { offset: rootOffset > rows.length ? count : offset, count }
}
