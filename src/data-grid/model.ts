// Feature configuration adapted from Xplat packages/table (MIT).
import {
  aggregationFns,
  columnFacetingFeature,
  columnFilteringFeature,
  columnGroupingFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  constructTable,
  createExpandedRowModel,
  createFacetedMinMaxValues,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createGroupedRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowAggregationFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowPinningFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
} from '@tanstack/table-core'

import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings'
import type {
  RowData,
  Table,
  TableOptions,
  TableState,
} from '@tanstack/table-core'

import { useMemo, useState, useSyncExternalStore } from 'react'

/** DOM-free TanStack features supported by the grid. */
export const dataGridFeatures = tableFeatures({
  coreReactivityFeature: storeReactivityBindings(),
  columnFacetingFeature,
  columnFilteringFeature,
  columnGroupingFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowAggregationFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowPinningFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  facetedRowModel: createFacetedRowModel(),
  facetedMinMaxValues: createFacetedMinMaxValues(),
  facetedUniqueValues: createFacetedUniqueValues(),
  sortFns,
  filterFns,
  aggregationFns,
})

/**
 * TanStack options for the grid, including controlled state and change callbacks.
 *
 * @featured
 */
export type DataGridOptions<T extends RowData> = Omit<
  TableOptions<typeof dataGridFeatures, T>,
  'features'
>

/** Creates a headless grid model with Xplat's TanStack feature set. */
export function createGridTable<T extends RowData>(
  options: DataGridOptions<T>,
) {
  return constructTable({
    ...options,
    features: dataGridFeatures,
    initialState: {
      pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
      ...options.initialState,
    },
  })
}

/** Subscribes a React component to the state of an existing grid table. */
export function useGridTableState<T extends RowData>(
  table: Table<typeof dataGridFeatures, T>,
): TableState<typeof dataGridFeatures> {
  const subscribe = useMemo(
    () => (notify: () => void) => {
      const subscription = table.store.subscribe(notify)

      return () => subscription.unsubscribe()
    },
    [table],
  )

  return useSyncExternalStore(subscribe, table.store.get, table.store.get)
}

/**
 * Binds the headless model to React and keeps caller-owned options current.
 *
 * @featured
 */
export function useGridTable<T extends RowData>(options: DataGridOptions<T>) {
  const [table] = useState(() => createGridTable(options))

  table.setOptions(() => ({ ...options, features: dataGridFeatures }))
  useGridTableState(table)
  return table
}
