import { type } from 'arktype'
import type {
  ColumnFiltersState,
  GroupingState,
  PaginationState,
  RowData,
  SortingState,
} from '@tanstack/table-core'

import {
  captureGridColumnLayout,
  resolveGridColumnLayout,
  type GridColumnLayout,
  type SavedGridColumnLayout,
} from 'onyxia/data-grid/column-layout.js'

import { canSetGridSearch } from 'onyxia/data-grid/filters.js'
import type { GridTable } from 'onyxia/data-grid/index.js'

/** Controlled state slices that determine a grid's result query. */
export interface GridQuery {
  /** Active sort keys in priority order. */
  sorting: SortingState
  /** Active column filters and their app-owned values. */
  columnFilters: ColumnFiltersState
  /** Ordered grouping columns. Older snapshots may omit this slice. */
  grouping?: GroupingState
  /** Current search value. */
  globalFilter: unknown
  /** Requested page and page size. */
  pagination: PaginationState
}

/** Versioned query snapshot for app-owned persistence. */
export interface SavedGridQuery {
  /** Snapshot format version. */
  version: 1
  /** Search, filter, sort, grouping, and pagination state. */
  query: GridQuery
}

/** Application rules for migrating a query and accepting decoded filter values. */
export interface GridQueryValidation {
  /** One-hop mapping from saved column IDs to current IDs. */
  columnAliases?: ReadonlyMap<string, string>
  /** Allowed restored page sizes. An unsupported size falls back to the first valid entry. */
  pageSizes?: readonly number[]
  /** Converts a saved search before validation. Return the original value to preserve it. */
  migrateGlobalFilter?: (value: unknown) => unknown
  /** Converts a saved filter using the current column ID before validation. */
  migrateColumnFilter?: (columnId: string, value: unknown) => unknown
  /** Accepts a decoded search value. Omit for trusted values. */
  globalFilter?: (value: unknown) => boolean
  /** Accepts a decoded filter value for the specific column. Omit for trusted values. */
  columnFilter?: (columnId: string, value: unknown) => boolean
}

/**
 * Captures the current query without retaining table-owned state arrays or records. Filter values remain app-owned.
 *
 * @featured
 */
export function captureGridQuery<T extends RowData>(table: GridTable<T>): SavedGridQuery {
  const { sorting, columnFilters, grouping, globalFilter, pagination } = table.store.get()

  return {
    version: 1,
    query: {
      sorting: sorting.map(({ id, desc }) => ({ id, desc })),
      columnFilters: columnFilters.map(({ id, value }) => ({ id, value })),
      grouping: [...grouping],
      globalFilter,
      pagination: { ...pagination },
    },
  }
}

/**
 * Resolves a saved query against current table capabilities.
 * Starts at page one when migration changes a value or page size, or validation discards a sort, filter, or grouping. The app applies the returned state.
 *
 * @featured
 */
export function resolveGridQuery<T extends RowData>(
  table: GridTable<T>,
  saved: unknown,
  validation: GridQueryValidation = {},
): GridQuery | undefined {
  const snapshot = record(saved)
  const query = record(snapshot?.query)
  const pagination = record(query?.pagination)

  if (
    snapshot?.version !== 1 ||
    !query ||
    !Array.isArray(query.sorting) ||
    !Array.isArray(query.columnFilters) ||
    !validInteger(pagination?.pageIndex, 0) ||
    !validInteger(pagination?.pageSize, 1)
  ) {
    return
  }

  const { pageSizes } = validation
  const pageSize =
    !pageSizes || pageSizes.includes(pagination.pageSize)
      ? pagination.pageSize
      : pageSizes.find((size) => validInteger(size, 1))

  if (pageSize === undefined) {
    return
  }

  const columns = new Map(table.getAllFlatColumns().map((column) => [column.id, column]))

  const sorting: SortingState = []
  const columnFilters: ColumnFiltersState = []
  const seenSorts = new Set<string>()
  const seenFilters = new Set<string>()
  const sortLimit =
    table.options.enableMultiSort === false
      ? 1
      : (table.options.maxMultiSortColCount ?? Number.MAX_SAFE_INTEGER)

  for (const entry of query.sorting) {
    const sort = record(entry)

    if (!sort || typeof sort.id !== 'string' || typeof sort.desc !== 'boolean') {
      continue
    }

    const id = validation.columnAliases?.get(sort.id) ?? sort.id
    const column = columns.get(id)

    if (
      column?.getCanSort() &&
      !seenSorts.has(id) &&
      sorting.length < sortLimit &&
      (sorting.length === 0 || column.getCanMultiSort())
    ) {
      sorting.push({ id, desc: sort.desc })
      seenSorts.add(id)
    }
  }

  let migratedColumnFilter = false

  for (const entry of query.columnFilters) {
    const filter = record(entry)

    if (!filter || typeof filter.id !== 'string') {
      continue
    }

    const id = validation.columnAliases?.get(filter.id) ?? filter.id

    if (
      !Object.hasOwn(filter, 'value') ||
      !columns.get(id)?.getCanFilter() ||
      seenFilters.has(id)
    ) {
      continue
    }

    const value = validation.migrateColumnFilter
      ? validation.migrateColumnFilter(id, filter.value)
      : filter.value

    if (validation.columnFilter && !validation.columnFilter(id, value)) {
      continue
    }

    migratedColumnFilter ||= !Object.is(value, filter.value)
    columnFilters.push({ id, value })
    seenFilters.add(id)
  }

  const grouping = Array.isArray(query.grouping)
    ? [
        ...new Set(
          query.grouping
            .filter((id): id is string => typeof id === 'string')
            .map((id) => validation.columnAliases?.get(id) ?? id)
            .filter((id) => columns.get(id)?.getCanGroup()),
        ),
      ]
    : undefined

  const canSearch = canSetGridSearch(table)
  const search =
    canSearch && validation.migrateGlobalFilter
      ? validation.migrateGlobalFilter(query.globalFilter)
      : query.globalFilter

  const globalFilter =
    canSearch && (!validation.globalFilter || validation.globalFilter(search)) ? search : undefined

  const queryChanged =
    pageSize !== pagination.pageSize ||
    migratedColumnFilter ||
    sorting.length !== query.sorting.length ||
    columnFilters.length !== query.columnFilters.length ||
    (Array.isArray(query.grouping) && grouping?.length !== query.grouping.length) ||
    !Object.is(globalFilter, query.globalFilter)

  return {
    sorting,
    columnFilters,
    ...(grouping && { grouping }),
    globalFilter,
    pagination: {
      pageIndex: queryChanged ? 0 : pagination.pageIndex,
      pageSize,
    },
  }
}

/** Versioned snapshot of result controls and column preferences. */
export interface SavedGridView {
  /** Snapshot format version. */
  version: 1
  /** Saved result controls. */
  query: SavedGridQuery
  /** Saved column preferences. */
  layout: SavedGridColumnLayout
}

/** Query and layout state that an app can apply together. */
export type GridView = GridQuery & GridColumnLayout

/** Captures query and layout together for app-owned saved views. */
export function captureGridView<T extends RowData>(table: GridTable<T>): SavedGridView {
  return {
    version: 1,
    query: captureGridQuery(table),
    layout: captureGridColumnLayout(table),
  }
}

/**
 * Resolves a complete saved view without changing the table.
 * A malformed query or layout rejects the view. Column aliases apply to both parts.
 */
export function resolveGridView<T extends RowData>(
  table: GridTable<T>,
  saved: unknown,
  validation: GridQueryValidation = {},
): GridView | undefined {
  const snapshot = record(saved)

  if (snapshot?.version !== 1) {
    return
  }

  const layout = resolveGridColumnLayout(table, snapshot.layout, validation.columnAliases)

  if (!layout) {
    return
  }

  const query = resolveGridQuery(table, snapshot.query, validation)

  return query ? { ...layout, ...query } : undefined
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

export const rowIndexOffsetSchema = type('0 <= number.integer <= 9007199254740991')

const safeInteger = type('-9007199254740991 <= number.integer <= 9007199254740991')

function validInteger(value: unknown, minimum: number): value is number {
  return safeInteger.allows(value) && value >= minimum
}
