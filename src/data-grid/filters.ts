import type { RowData } from '@tanstack/table-core'
import type { DataGridColumnFilter, GridTable } from 'onyxia/data-grid/index.js'

/** Search state and actions for an app-owned filter toolbar. */
export interface GridFilters {
  /** Current global filter value. */
  search: unknown
  /** Whether a global search value is applied. */
  hasSearch: boolean
  /** Whether any column filters are applied. */
  hasColumnFilters: boolean
  /** Whether a global or column filter is active. */
  active: boolean
  /** Whether the table currently permits global search. */
  canSearch: boolean
  /** Sets the global filter and returns to the first page when search is permitted. */
  setSearch: (value: unknown) => void
  /** Clears the applied search and returns to the first page, preserving column filters. */
  clearSearch: () => void
  /** Clears the global and column filters and returns to the first page. */
  clear: () => void
}

export function canSetGridSearch<T extends RowData>(table: GridTable<T>) {
  return (
    table.options.enableFilters !== false &&
    table.options.enableGlobalFilter !== false
  )
}

function hasGridSearch<T extends RowData>(table: GridTable<T>, value: unknown) {
  return table.options.manualFiltering
    ? value != null && value !== ''
    : Boolean(value)
}

/** Gets the search and filter reset bindings without rendering UI. */
export function getGridFilters<T extends RowData>(
  table: GridTable<T>,
): GridFilters {
  const { globalFilter, columnFilters } = table.store.get()

  const hasSearch = hasGridSearch(table, globalFilter)
  const hasColumnFilters = columnFilters.length > 0

  return {
    search: globalFilter,
    hasSearch,
    hasColumnFilters,
    active: hasSearch || hasColumnFilters,
    canSearch: canSetGridSearch(table),
    setSearch(value) {
      if (canSetGridSearch(table)) {
        table.setGlobalFilter(value)
        table.setPageIndex(0)
      }
    },
    clearSearch() {
      if (hasGridSearch(table, table.store.get().globalFilter)) {
        table.setGlobalFilter(undefined)
        table.setPageIndex(0)
      }
    },
    clear() {
      table.setGlobalFilter(undefined)
      table.setColumnFilters([])
      table.setPageIndex(0)
    },
  }
}

/** An active filter whose column is hidden. */
export interface GridHiddenFilter {
  /** Stable column ID. */
  columnId: string
  /** String header or column ID when the app renders its own header template. */
  label: string
  /** Current filter value, which may be an app-owned structured value. */
  value: unknown
  /** Clears this filter and returns to the first page if it remains active and applicable. */
  clear: () => void
}

/** An applied column filter and its independent clear action. */
export interface GridActiveColumnFilter extends GridHiddenFilter {
  /** Whether the filtered column is currently hidden. */
  hidden: boolean
}

/** Lists applied column filters in state order, including filters on hidden columns. */
export function getGridActiveColumnFilters<T extends RowData>(
  table: GridTable<T>,
): GridActiveColumnFilter[] {
  return readColumnFilters(table, false)
}

/** Lists active filters on hidden columns with individual clear actions. */
export function getGridHiddenFilters<T extends RowData>(
  table: GridTable<T>,
): GridHiddenFilter[] {
  return readColumnFilters(table, true).map(
    ({ hidden: _hidden, ...filter }) => filter,
  )
}

function readColumnFilters<T extends RowData>(
  table: GridTable<T>,
  hiddenOnly: boolean,
): GridActiveColumnFilter[] {
  return table.store.get().columnFilters.flatMap(({ id, value }) => {
    const column = table.getColumn(id)

    if (!column || (hiddenOnly && column.getIsVisible())) {
      return []
    }

    const header = column.columnDef.header

    return [
      {
        columnId: id,
        hidden: !column.getIsVisible(),
        label: typeof header === 'string' ? header : id,
        value,
        clear() {
          const current = table.getColumn(id)

          if (
            current &&
            (!hiddenOnly || !current.getIsVisible()) &&
            table.store.get().columnFilters.some((filter) => filter.id === id)
          ) {
            table.setColumnFilters((filters) =>
              filters.filter((filter) => filter.id !== id),
            )

            table.setPageIndex(0)
          }
        },
      },
    ]
  })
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
