import type {
  ColumnFiltersState,
  PaginationState,
  SortingState,
} from '@tanstack/table-core'

interface GridResultView {
  pagination: PaginationState
  sorting: SortingState
  columnFilters: ColumnFiltersState
  globalFilter: unknown
}

export function gridResultViewChanged(
  previous: GridResultView,
  next: GridResultView,
  resetOnQueryChange: boolean,
): boolean {
  if (
    previous.pagination.pageIndex !== next.pagination.pageIndex ||
    previous.pagination.pageSize !== next.pagination.pageSize
  ) {
    return true
  }

  if (!resetOnQueryChange) {
    return false
  }

  return (
    !sameFilterValue(previous.globalFilter, next.globalFilter) ||
    previous.sorting.length !== next.sorting.length ||
    previous.sorting.some(({ id, desc }, index) => {
      const sort = next.sorting[index]

      return sort?.id !== id || sort.desc !== desc
    }) ||
    previous.columnFilters.length !== next.columnFilters.length ||
    previous.columnFilters.some(({ id, value }, index) => {
      const filter = next.columnFilters[index]

      return filter?.id !== id || !sameFilterValue(value, filter.value)
    })
  )
}

function sameFilterValue(first: unknown, second: unknown): boolean {
  return (
    Object.is(first, second) ||
    (Array.isArray(first) &&
      Array.isArray(second) &&
      first.length === second.length &&
      first.every((value, index) => Object.is(value, second[index])))
  )
}
