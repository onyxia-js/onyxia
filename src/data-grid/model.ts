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
import type { RowData, Table, TableOptions, TableState } from '@tanstack/table-core'

import { useLayoutEffect, useState } from 'react'
import { proxy, readonly, ref, type ReadonlyProxy } from 'onyxia/valtio/index.js'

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
export function createGridTable<T extends RowData>(options: DataGridOptions<T>) {
  return constructTable({
    ...options,
    features: dataGridFeatures,
    initialState: {
      pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
      ...options.initialState,
    },
  })
}

/** A stable table and its live, read-only state for independently rendered controls. */
export interface GridController<T extends RowData> {
  /** TanStack model for row queries and actions. */
  readonly table: Table<typeof dataGridFeatures, T>
  /** Read with useSnapshot from onyxia/valtio. Each table state field updates independently. */
  readonly state$: ReadonlyProxy<TableState<typeof dataGridFeatures>>
}

function createController<T extends RowData>(options: DataGridOptions<T>) {
  const table = createGridTable(options)
  type State = TableState<typeof dataGridFeatures>
  const state = proxy({} as State)
  let previous: State | undefined

  function sync() {
    const next = table.store.get()

    // TanStack replaces immutable slices. Keep them opaque so Valtio never
    // proxies caller-owned values or walks a large selection on a sort change.
    for (const key of Object.keys(next) as (keyof State)[]) {
      const value = next[key]

      if (!previous || !Object.is(previous[key], value)) {
        Reflect.set(state, key, value !== null && typeof value === 'object' ? ref(value) : value)
      }
    }

    previous = next
  }

  sync()

  const grid: GridController<T> = { table, state$: readonly(state) }

  function connect() {
    const subscription = table.store.subscribe(sync)

    sync()
    return () => subscription.unsubscribe()
  }

  return { grid, connect }
}

/**
 * Owns a stable grid without subscribing its owner to table changes.
 * Pass immutable state updates and read the fields you render with useSnapshot.
 *
 * @featured
 */
export function useDataGrid<T extends RowData>(options: DataGridOptions<T>): GridController<T> {
  const [{ grid, connect }] = useState(() => createController(options))

  grid.table.setOptions(() => ({ ...options, features: dataGridFeatures }))
  useLayoutEffect(connect, [connect])
  return grid
}
