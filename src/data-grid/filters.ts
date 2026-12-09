import type { RowData } from '@tanstack/table-core'
import type { DataGridColumnFilter, GridTable } from './index.tsx'

/** Search state and actions for an app-owned filter toolbar. */
export interface GridFilters {
  /** Current global filter value. */
  search: unknown
  /** Whether a global or column filter is active. */
  active: boolean
  /** Sets the global filter and returns to the first page. */
  setSearch: (value: unknown) => void
  /** Clears the global and column filters and returns to the first page. */
  clear: () => void
}

/** Gets the search and filter reset bindings without rendering UI. */
export function getGridFilters<T extends RowData>(
  table: GridTable<T>,
): GridFilters {
  const { globalFilter, columnFilters } = table.store.get()

  const hasSearch = table.options.manualFiltering
    ? globalFilter != null && globalFilter !== ''
    : Boolean(globalFilter)

  return {
    search: globalFilter,
    active: hasSearch || columnFilters.length > 0,
    setSearch(value) {
      table.setGlobalFilter(value)
      table.setPageIndex(0)
    },
    clear() {
      table.setGlobalFilter(undefined)
      table.setColumnFilters([])
      table.setPageIndex(0)
    },
  }
}

/** Gets a filter binding for an eligible column, including access to its facets. */
export function getGridColumnFilter<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
): DataGridColumnFilter<T> | undefined {
  const column = table.getColumn(columnId)

  if (!column?.getCanFilter()) {
    return
  }

  return {
    column,
    value: column.getFilterValue(),
    setValue(value) {
      const current = table.getColumn(columnId)

      if (current?.getCanFilter()) {
        current.setFilterValue(value)
        table.setPageIndex(0)
      }
    },
  }
}
