import { gridBooleanFilter } from '../src/data-grid/boolean-filter.ts'
import {
  gridDateRangeFilter,
  parseGridDateRange,
} from '../src/data-grid/date-range.ts'

import {
  captureGridQuery,
  captureGridView,
  resolveGridQuery,
  resolveGridView,
} from '../src/data-grid/query.ts'

import { expect, test } from 'bun:test'
import { columnTracks, columnWindow } from '../src/data-grid/body-columns.ts'
import { getGridColumnSteps } from '../src/data-grid/column-handle.ts'
import {
  captureGridColumnLayout,
  resolveGridColumnLayout,
} from '../src/data-grid/column-layout.ts'

import { columnRevealOffset } from '../src/data-grid/column-reveal.ts'
import {
  getGridColumnSettings,
  resetGridColumnSettings,
} from '../src/data-grid/column-settings.ts'

import {
  getGridColumnSort,
  getGridSortControls,
} from '../src/data-grid/column-sort.ts'

import { exportGridCsv, streamGridCsv } from '../src/data-grid/csv.ts'
import { getGridEmptyState } from '../src/data-grid/empty-state.ts'
import {
  getGridColumnFacets,
  getGridFacetSearch,
  gridFacetFilter,
} from '../src/data-grid/facets.ts'

import {
  getGridActiveColumnFilters,
  getGridColumnFilter,
  getGridFilters,
  getGridHiddenFilters,
} from '../src/data-grid/filters.ts'

import { gridHeaderRows } from '../src/data-grid/header-rows.ts'
import { getGridLoadMore } from '../src/data-grid/load-more.ts'
import { getGridMatchingSelection } from '../src/data-grid/matching-selection.ts'

import {
  createGridTable,
  type DataGridOptions,
} from '../src/data-grid/model.ts'

import { getGridPageSelection } from '../src/data-grid/page-selection.ts'
import {
  getGridPagination,
  getGridRowPage,
} from '../src/data-grid/pagination.ts'

import { getGridRefresh } from '../src/data-grid/refresh.ts'
import { gridResultViewChanged } from '../src/data-grid/result-view.ts'
import {
  captureGridExpansion,
  expandGridRowAncestors,
  getGridExpansionControls,
  getGridRowExpansion,
  resolveGridExpansion,
} from '../src/data-grid/row-expansion.ts'

import {
  captureGridRowPinning,
  getGridRowPinning,
  resolveGridRowPinning,
} from '../src/data-grid/row-pinning.ts'

import {
  getGridRowSteps,
  requestGridRowMove,
} from '../src/data-grid/row-reorder.ts'

import {
  getGridRowSelection,
  getGridSelection,
  setGridRowRangeSelected,
} from '../src/data-grid/selection.ts'

const data = [
  { id: 'a', name: 'Ada', team: 'Design', points: 2 },
  { id: 'b', name: 'Bob', team: 'Design', points: 3 },
  { id: 'c', name: 'Cas', team: 'Ops', points: 7 },
]

type Person = (typeof data)[number]
const options: DataGridOptions<Person> = {
  data,
  getRowId: (row) => row.id,
  columns: [
    { accessorKey: 'name' },
    { accessorKey: 'team' },
    { accessorKey: 'points', aggregationFn: 'sum' },
  ],
}

test('controlled sorting waits for the owner and page selection preserves stable IDs', () => {
  let sorting: { id: string; desc: boolean }[] = []
  const table = createGridTable({
    ...options,
    initialState: { pagination: { pageIndex: 0, pageSize: 1 } },
    state: { sorting },
    onSortingChange: (update) => {
      sorting = typeof update === 'function' ? update(sorting) : update
    },
  })

  table.toggleAllPageRowsSelected(true)
  table.setSorting([{ id: 'points', desc: true }])
  expect(table.getRowModel().rows[0]?.id).toBe('a')
  table.setOptions((prev) => ({ ...prev, state: { sorting } }))
  expect(table.getRowModel().rows[0]?.id).toBe('c')
  table.toggleAllPageRowsSelected(true)
  expect(table.store.get().rowSelection).toEqual({ a: true, c: true })
  table.toggleAllPageRowsSelected(false)
  expect(table.store.get().rowSelection).toEqual({ a: true })
})

test('boolean filters preserve false and do not match blank or string values', () => {
  const table = createGridTable({
    data: [
      { reviewed: true },
      { reviewed: false },
      { reviewed: null },
      { reviewed: 'false' },
    ],
    columns: [{ accessorKey: 'reviewed', filterFn: gridBooleanFilter }],
  })

  const filter = getGridColumnFilter(table, 'reviewed')

  filter?.setValue(false)

  const snapshot = captureGridQuery(table)

  expect(snapshot.query.columnFilters).toEqual([
    { id: 'reviewed', value: false },
  ])

  expect(resolveGridQuery(table, snapshot)?.columnFilters).toEqual(
    snapshot.query.columnFilters,
  )

  expect(table.getRowModel().rows.map((row) => row.original.reviewed)).toEqual([
    false,
  ])

  filter?.setValue(true)
  expect(table.getRowModel().rows.map((row) => row.original.reviewed)).toEqual([
    true,
  ])

  filter?.setValue(undefined)
  expect(table.getRowModel().rows).toHaveLength(4)
})

test('calendar-date ranges validate leap days and include both bounds without time zones', () => {
  expect(parseGridDateRange('2023-02-29', '')).toBeUndefined()
  expect(parseGridDateRange('2024-02-30', '')).toBeUndefined()
  expect(parseGridDateRange('2024-03-01', '2024-02-29')).toBeUndefined()
  expect(parseGridDateRange('', '2024-02-29')).toEqual([null, '2024-02-29'])

  const table = createGridTable({
    data: [
      { date: '2024-02-28' },
      { date: '2024-02-29' },
      { date: '2024-03-01' },
      { date: '2024-02-30' },
      { date: null },
    ],
    columns: [{ accessorKey: 'date', filterFn: gridDateRangeFilter }],
  })

  getGridColumnFilter(table, 'date')?.setValue(
    parseGridDateRange('2024-02-29', '2024-03-01'),
  )

  expect(table.getRowModel().rows.map((row) => row.original.date)).toEqual([
    '2024-02-29',
    '2024-03-01',
  ])

  getGridColumnFilter(table, 'date')?.setValue(
    parseGridDateRange('', '2024-02-29'),
  )

  expect(table.getRowModel().rows.map((row) => row.original.date)).toEqual([
    '2024-02-28',
    '2024-02-29',
  ])

  getGridColumnFilter(table, 'date')?.setValue(parseGridDateRange('', ''))
  expect(table.getRowModel().rows).toHaveLength(5)
})

test('a saved query restores valid filters, grouping, and sort priority against the current schema', () => {
  const table = createGridTable({
    ...options,
    initialState: {
      sorting: [
        { id: 'name', desc: true },
        { id: 'team', desc: false },
      ],
      columnFilters: [
        { id: 'name', value: 'Ada' },
        { id: 'points', value: [2, 10] },
      ],
      grouping: ['name', 'team'],
      globalFilter: 'Design',
      pagination: { pageIndex: 3, pageSize: 10 },
    },
  })

  const saved = captureGridQuery(table)

  expect(resolveGridQuery(table, saved)).toEqual(saved.query)

  table.setOptions((previous) => ({
    ...previous,
    columns: [
      { accessorKey: 'name', enableSorting: false, enableGrouping: false },
      ...options.columns.slice(1),
    ],
  }))

  table.setGrouping([])
  table.setSorting([])
  table.setGlobalFilter(undefined)

  expect(
    resolveGridQuery(table, saved, {
      columnFilter: (id, value) => id === 'name' && typeof value === 'string',
      globalFilter: (value) => typeof value === 'string',
    }),
  ).toEqual({
    sorting: [{ id: 'team', desc: false }],
    columnFilters: [{ id: 'name', value: 'Ada' }],
    grouping: ['team'],
    globalFilter: 'Design',
    pagination: { pageIndex: 0, pageSize: 10 },
  })

  expect(
    resolveGridQuery(table, {
      ...saved,
      query: { ...saved.query, grouping: undefined },
    }),
  ).not.toHaveProperty('grouping')

  expect(resolveGridQuery(table, { ...saved, version: 2 })).toBeUndefined()
  expect(
    resolveGridQuery(table, {
      ...saved,
      query: { ...saved.query, pagination: { pageIndex: 0, pageSize: 0 } },
    }),
  ).toBeUndefined()
})

test('saved query values migrate before validation and reset the page only when changed', () => {
  const table = createGridTable(options)
  const saved = {
    version: 1,
    query: {
      sorting: [],
      columnFilters: [{ id: 'department', value: 'Creative' }],
      globalFilter: { query: 'Ada' },
      pagination: { pageIndex: 4, pageSize: 10 },
    },
  }

  const restored = resolveGridQuery(table, saved, {
    columnAliases: new Map([['department', 'team']]),
    migrateColumnFilter: (id, value) =>
      id === 'team' && value === 'Creative' ? ['Design'] : value,
    columnFilter: (id, value) => id === 'team' && Array.isArray(value),
    migrateGlobalFilter: (value) => (value as { query: string }).query,
    globalFilter: (value) => typeof value === 'string',
  })

  expect(restored).toEqual({
    sorting: [],
    columnFilters: [{ id: 'team', value: ['Design'] }],
    globalFilter: 'Ada',
    pagination: { pageIndex: 0, pageSize: 10 },
  })

  const unchanged = { ...restored, pagination: { pageIndex: 4, pageSize: 10 } }

  expect(
    resolveGridQuery(
      table,
      { version: 1, query: unchanged },
      {
        migrateColumnFilter: (_id, value) => value,
        migrateGlobalFilter: (value) => value,
      },
    ),
  ).toEqual(unchanged)
})

test('saved queries use a supported page size and reset the page only when it changes', () => {
  const table = createGridTable(options)
  const saved = {
    version: 1,
    query: {
      sorting: [],
      columnFilters: [],
      globalFilter: 'Ada',
      pagination: { pageIndex: 4, pageSize: 25 },
    },
  }

  expect(
    resolveGridQuery(table, saved, { pageSizes: [10, 25] })?.pagination,
  ).toEqual({ pageIndex: 4, pageSize: 25 })

  expect(
    resolveGridQuery(table, saved, { pageSizes: [0, 50, 10] })?.pagination,
  ).toEqual({ pageIndex: 0, pageSize: 50 })

  expect(
    resolveGridQuery(table, saved, { pageSizes: [0, NaN] }),
  ).toBeUndefined()
})

test('saved global search respects filter permissions and resets the page', () => {
  const table = createGridTable({
    ...options,
    manualFiltering: true,
    initialState: {
      globalFilter: 0,
      columnFilters: [{ id: 'name', value: 'Ada' }],
      pagination: { pageIndex: 3, pageSize: 10 },
    },
  })

  const saved = captureGridQuery(table)

  table.setOptions((previous) => ({ ...previous, enableGlobalFilter: false }))
  expect(resolveGridQuery(table, saved)).toEqual({
    ...saved.query,
    globalFilter: undefined,
    pagination: { pageIndex: 0, pageSize: 10 },
  })

  table.setOptions((previous) => ({ ...previous, enableFilters: false }))
  expect(resolveGridQuery(table, saved)).toEqual({
    ...saved.query,
    globalFilter: undefined,
    columnFilters: [],
    pagination: { pageIndex: 0, pageSize: 10 },
  })
})

test('explicit column sorting preserves priority and respects removal settings', () => {
  const table = createGridTable({ ...options, enableMultiRemove: false })
  const team = getGridColumnSort(table, 'team')
  const name = getGridColumnSort(table, 'name')

  team?.setDirection('asc')
  name?.setDirection('desc')
  name?.setDirection('desc')
  expect(table.store.get().sorting).toEqual([
    { id: 'team', desc: false },
    { id: 'name', desc: true },
  ])

  expect(getGridColumnSort(table, 'name')?.priority).toBe(2)
  expect(
    getGridColumnSort(table, 'name')?.labelSuffix({
      sorted: () => ' (descendente)',
      sortPriority: (priority) => ` (prioridad ${priority})`,
    }),
  ).toBe(' (descendente) (prioridad 2)')

  expect(getGridColumnSort(table, 'name')?.canRemove).toBe(false)
  name?.clear()
  expect(table.store.get().sorting).toHaveLength(2)
  table.setOptions((prev) => ({ ...prev, enableMultiRemove: true }))
  name?.clear()
  expect(table.store.get().sorting).toEqual([{ id: 'team', desc: false }])

  table.setOptions((prev) => ({ ...prev, enableMultiSort: false }))
  name?.setDirection('desc')
  expect(table.store.get().sorting).toEqual([{ id: 'name', desc: true }])
})

test('sort panel controls include sortable groups and hidden leaves without duplicates', () => {
  const table = createGridTable({
    ...options,
    columns: [
      {
        id: 'person',
        header: 'Person',
        accessorFn: (row) => row.name,
        columns: options.columns,
      },
    ],
    initialState: {
      sorting: [
        { id: 'person', desc: true },
        { id: 'team', desc: false },
      ],
      columnVisibility: { team: false },
      columnPinning: { start: ['name'], end: [] },
    },
  })

  const controls = getGridSortControls(table)

  expect(controls.multipleSorts).toBe(true)
  expect(controls.columns.map(({ columnId }) => columnId)).toEqual([
    'person',
    'name',
    'team',
    'points',
  ])

  expect(controls.columns[0]?.sort.direction).toBe('desc')
  controls.columns[0]?.sort.clear()
  expect(getGridSortControls(table).multipleSorts).toBe(false)
  expect(table.store.get().sorting).toEqual([{ id: 'team', desc: false }])

  table.setOptions((previous) => ({ ...previous, groupedColumnMode: 'remove' }))
  table.setGrouping(['team'])
  expect(
    getGridSortControls(table).columns.map(({ columnId }) => columnId),
  ).toEqual(['person', 'name', 'points', 'team'])
})

test('controlled explicit sort actions compose before the owner renders', () => {
  let sorting = [{ id: 'name', desc: false }]
  const table = createGridTable({
    ...options,
    state: { sorting },
    maxMultiSortColCount: 2,
    onSortingChange(update) {
      sorting = typeof update === 'function' ? update(sorting) : update
    },
  })

  const name = getGridColumnSort(table, 'name')
  const team = getGridColumnSort(table, 'team')
  const points = getGridColumnSort(table, 'points')

  name?.setDirection('desc')
  name?.setDirection('asc')
  expect(sorting).toEqual([{ id: 'name', desc: false }])
  team?.setDirection('asc')
  points?.setDirection('desc')
  expect(sorting).toEqual([
    { id: 'team', desc: false },
    { id: 'points', desc: true },
  ])

  team?.clear()
  expect(sorting).toEqual([{ id: 'points', desc: true }])
})

test('retained sort and filter controls respect updated column permissions', () => {
  const table = createGridTable({
    ...options,
    manualPagination: true,
    initialState: {
      sorting: [
        { id: 'team', desc: false },
        { id: 'name', desc: false },
      ],
      pagination: { pageIndex: 1, pageSize: 10 },
    },
  })

  const sort = getGridColumnSort(table, 'name')
  const filter = getGridColumnFilter(table, 'name')

  table.setOptions((previous) => ({
    ...previous,
    columns: [
      { accessorKey: 'name', enableSorting: false, enableColumnFilter: false },
      ...options.columns.slice(1),
    ],
  }))

  sort?.earlier?.()
  sort?.setDirection('desc')
  sort?.cycle()
  sort?.toggleFromEvent({ shiftKey: true })
  sort?.clear()
  filter?.setValue('Ada')
  expect(table.store.get().sorting).toEqual([
    { id: 'team', desc: false },
    { id: 'name', desc: false },
  ])

  expect(table.store.get().columnFilters).toEqual([])
  expect(table.store.get().pagination.pageIndex).toBe(1)
})

test('sort priority moves preserve directions and recheck the current sort order', () => {
  const table = createGridTable({
    ...options,
    initialState: {
      sorting: [
        { id: 'team', desc: false },
        { id: 'name', desc: true },
      ],
    },
  })

  const name = getGridColumnSort(table, 'name')

  expect(name?.priority).toBe(2)
  expect(name?.later).toBeUndefined()
  name?.earlier?.()
  name?.earlier?.()
  expect(table.store.get().sorting).toEqual([
    { id: 'name', desc: true },
    { id: 'team', desc: false },
  ])

  expect(getGridColumnSort(table, 'name')?.priority).toBe(1)
  getGridColumnSort(table, 'name')?.later?.()
  expect(table.store.get().sorting.map(({ id }) => id)).toEqual([
    'team',
    'name',
  ])
})

test('grouping aggregates before expansion and preserves the aligned pinned leaf order', () => {
  const table = createGridTable(options)

  table.setGrouping(['team'])

  const [group] = table.getRowModel().rows

  if (!group) {
    throw new Error('Expected a grouped row')
  }

  expect(group.getValue('points')).toBe(5)
  expect(table.getRowModel().rows).toHaveLength(2)

  const disclosure = getGridRowExpansion(group)

  expect(disclosure?.expanded).toBe(false)
  expect(disclosure?.childCount).toBe(2)
  disclosure?.setExpanded(true)
  expect(getGridRowExpansion(group)?.expanded).toBe(true)
  expect(table.getRowModel().rows).toHaveLength(4)

  const leaf = table.getRowModel().rows[1]

  if (!leaf) {
    throw new Error('Expected an expanded leaf row')
  }

  expect(getGridRowExpansion(leaf)).toBeUndefined()
  disclosure?.setExpanded(false)
  expect(expandGridRowAncestors(table, leaf.id)).toBe(true)
  expect(table.getRowModel().rows.map(({ id }) => id)).toContain(leaf.id)
  table.getColumn('points')?.pin('start')
  table.getColumn('name')?.toggleVisibility(false)

  const headers = table
    .getHeaderGroups()
    .at(-1)
    ?.headers.map((header) => header.column.id)

  const [row] = table.getRowModel().rows

  if (!row) {
    throw new Error('Expected a displayed row')
  }

  const cells = [
    ...row.getStartVisibleCells(),
    ...row.getCenterVisibleCells(),
    ...row.getEndVisibleCells(),
  ]

  expect(headers).toEqual(['points', 'team'])
  expect(cells.map((cell) => cell.column.id)).toEqual(headers)
})

test('headless expansion controls expose actions for loaded groups', () => {
  const table = createGridTable(options)

  expect(getGridExpansionControls(table).canExpand).toBe(false)
  table.setGrouping(['team'])

  const expansion = getGridExpansionControls(table)

  expect(expansion.canExpand).toBe(true)
  expect(expansion.canCollapse).toBe(false)
  expansion.expandAll()
  expect(table.store.get().expanded).toBe(true)
  expect(getGridExpansionControls(table).canExpand).toBe(false)
  expect(getGridExpansionControls(table).canCollapse).toBe(true)
  expansion.collapseAll()
  expect(table.store.get().expanded).toEqual({})
})

test('column steps stop at resize bounds and preserve hidden columns in a reorder', () => {
  const table = createGridTable({
    ...options,
    defaultColumn: { size: 150, minSize: 147, maxSize: 154 },
  })

  getGridColumnSteps(table, 'name', 'resize').increase?.()
  expect(table.getColumn('name')?.getSize()).toBe(154)
  expect(getGridColumnSteps(table, 'name', 'resize').increase).toBeUndefined()
  getGridColumnSteps(table, 'name', 'resize').decrease?.()
  expect(table.getColumn('name')?.getSize()).toBe(147)

  table.getColumn('team')?.toggleVisibility(false)
  expect(getGridColumnSteps(table, 'name', 'reorder').decrease).toBeUndefined()
  getGridColumnSteps(table, 'name', 'reorder').increase?.()
  expect(table.getVisibleLeafColumns().map((column) => column.id)).toEqual([
    'points',
    'name',
  ])

  expect(table.store.get().columnOrder).toEqual(['team', 'points', 'name'])
  expect(getGridColumnSteps(table, 'name', 'reorder').increase).toBeUndefined()
})

test('controlled column resize steps accumulate within the current width limits', () => {
  let columnSizing: Record<string, number> = {}
  const table = createGridTable({
    ...options,
    defaultColumn: { size: 150, minSize: 145, maxSize: 175 },
    state: { columnSizing },
    onColumnSizingChange(update) {
      columnSizing =
        typeof update === 'function' ? update(columnSizing) : update
    },
  })

  const steps = getGridColumnSteps(table, 'name', 'resize')

  steps.increase?.()
  steps.increase?.()
  expect(columnSizing).toEqual({ name: 170 })
  steps.increase?.()
  steps.increase?.()
  expect(columnSizing).toEqual({ name: 175 })
  steps.decrease?.()
  expect(columnSizing).toEqual({ name: 165 })
})

test('controlled column reorder steps compose across hidden and pinned columns', () => {
  let columnOrder: string[] = []
  const table = createGridTable({
    ...options,
    columns: [
      ...options.columns,
      { id: 'note', accessorFn: () => 'Notes' },
      { id: 'owner', accessorFn: () => 'Unassigned' },
    ],
    initialState: {
      columnVisibility: { team: false },
      columnPinning: { start: ['owner'], end: [] },
    },
    state: { columnOrder },
    onColumnOrderChange(update) {
      columnOrder = typeof update === 'function' ? update(columnOrder) : update
    },
  })

  const steps = getGridColumnSteps(table, 'name', 'reorder')

  steps.increase?.()
  steps.increase?.()
  steps.increase?.()
  expect(columnOrder).toEqual(['team', 'points', 'note', 'name', 'owner'])
  table.setOptions((old) => ({ ...old, state: { columnOrder } }))
  expect(table.getCenterVisibleLeafColumns().map(({ id }) => id)).toEqual([
    'points',
    'note',
    'name',
  ])

  expect(table.getStartVisibleLeafColumns().map(({ id }) => id)).toEqual([
    'owner',
  ])
})

test('column reveal accounts for pinned gutters in both reading directions', () => {
  const column = (
    id: string,
    size: number,
    pin: false | 'start' | 'end' = false,
  ) => ({
    id,
    getSize: () => size,
    getIsPinned: () => pin,
  })

  const layout = {
    columns: [
      column('a', 75, 'start'),
      column('b', 90),
      column('c', 100),
      column('d', 75, 'end'),
    ],
    id: 'c',
    viewport: 300,
    startGutter: 30,
    endGutter: 20,
  }

  expect(columnRevealOffset({ ...layout, direction: 'ltr', offset: 0 })).toBe(
    90,
  )

  expect(columnRevealOffset({ ...layout, direction: 'rtl', offset: 90 })).toBe(
    0,
  )

  expect(
    columnRevealOffset({ ...layout, id: 'a', direction: 'ltr', offset: 40 }),
  ).toBe(40)

  expect(
    columnRevealOffset({
      ...layout,
      id: 'hidden',
      direction: 'ltr',
      offset: 0,
    }),
  ).toBeUndefined()
})

test('nested header spans split at pin boundaries and keep widths after hiding a child', () => {
  const table = createGridTable({
    ...options,
    columns: [
      {
        id: 'identity',
        columns: [
          { accessorKey: 'name', size: 180 },
          { accessorKey: 'team', size: 140 },
        ],
      },
      { accessorKey: 'points', size: 90 },
    ],
  })

  const positions = () =>
    gridHeaderRows(table).map(({ headers }) =>
      headers.map(({ header, firstColumn }) => [header.column.id, firstColumn]),
    )

  expect(positions()).toEqual([
    [
      ['identity', 1],
      ['points', 3],
    ],
    [
      ['name', 1],
      ['team', 2],
      ['points', 3],
    ],
  ])

  table.getColumn('name')?.pin('start')
  table.getColumn('points')?.pin('end')

  const widths = () =>
    gridHeaderRows(table).map(({ headers }) =>
      headers.map(({ header, pin }) => [
        header.column.id,
        pin,
        header.getSize(),
        header.colSpan,
      ]),
    )

  expect(widths()).toEqual([
    [
      ['identity', 'start', 180, 1],
      ['identity', false, 140, 1],
      ['points', 'end', 90, 1],
    ],
    [
      ['name', 'start', 180, 1],
      ['team', false, 140, 1],
      ['points', 'end', 90, 1],
    ],
  ])

  expect(positions()[0]).toEqual([
    ['identity', 1],
    ['identity', 2],
    ['points', 3],
  ])

  table.getColumn('team')?.toggleVisibility(false)
  expect(widths()).toEqual([
    [
      ['identity', 'start', 180, 1],
      ['points', 'end', 90, 1],
    ],
    [
      ['name', 'start', 180, 1],
      ['points', 'end', 90, 1],
    ],
  ])
})

test('a saved layout keeps stable preferences across column schema changes', () => {
  const old = createGridTable(options)

  old.setColumnOrder(['points', 'name', 'team'])
  old.setColumnSizing({ name: 290, points: 110, team: 120 })
  old.setColumnVisibility({ name: false, team: false })
  old.setColumnPinning({ start: ['name'], end: ['points'] })

  const captured = captureGridColumnLayout(old)

  old.setColumnPinning({ start: [], end: [] })
  expect(captured.layout.columnPinning).toEqual({
    start: ['name'],
    end: ['points'],
  })

  const next = createGridTable({
    ...options,
    columns: [
      { accessorKey: 'name', enableHiding: false, maxSize: 200 },
      { accessorKey: 'points', enablePinning: false },
      { id: 'note', accessorFn: () => '' },
    ],
  })

  const layout = resolveGridColumnLayout(
    next,
    JSON.parse(JSON.stringify(captured)),
  )

  expect(layout).toEqual({
    columnOrder: ['points', 'name', 'note'],
    columnSizing: { name: 200, points: 110 },
    columnVisibility: {},
    columnPinning: { start: ['name'], end: [] },
  })

  const restored = createGridTable({ ...next.options, initialState: layout })

  expect(restored.getVisibleLeafColumns().map((column) => column.id)).toEqual([
    'points',
    'name',
    'note',
  ])

  expect(restored.getColumn('name')?.getSize()).toBe(200)
})

test('restoring saved preferences keeps default slots, sizing, visibility and pins for new columns', () => {
  const old = createGridTable(options)

  old.setColumnOrder(['team', 'points', 'name'])
  old.setColumnVisibility({ team: false })
  old.setColumnSizing({ name: 220 })

  const snapshot = captureGridColumnLayout(old)
  const updated = createGridTable({
    ...options,
    columns: [
      ...options.columns,
      { id: 'region', accessorFn: () => 'Europe' },
      { id: 'status', accessorFn: () => 'Active', maxSize: 160 },
      { id: 'owner', accessorFn: () => 'Unknown', enableHiding: false },
    ],
    initialState: {
      columnOrder: ['name', 'status', 'team', 'points', 'region', 'owner'],
      columnVisibility: { name: false, region: false, owner: false },
      columnSizing: { name: 130, status: 200 },
      columnPinning: { start: ['name', 'status'], end: ['owner'] },
    },
  })

  const serialized = JSON.parse(JSON.stringify(snapshot))
  const restored = resolveGridColumnLayout(updated, serialized)

  expect(restored).toEqual({
    columnOrder: ['team', 'status', 'points', 'name', 'region', 'owner'],
    columnVisibility: { team: false, region: false },
    columnSizing: { name: 220, status: 160 },
    columnPinning: { start: ['status'], end: ['owner'] },
  })

  // Layouts captured before the schema IDs were stored still restore.
  expect(
    resolveGridColumnLayout(updated, {
      version: 1,
      layout: snapshot.layout,
    }),
  ).toEqual(snapshot.layout)
})

test('new pins retain their default positions while saved columns keep their pin edges', () => {
  const previous = createGridTable(options)

  previous.setColumnPinning({ start: ['team', 'name'], end: ['points'] })

  const current = createGridTable({
    ...options,
    columns: [
      ...options.columns,
      { id: 'status', accessorFn: () => 'Active' },
      { id: 'owner', accessorFn: () => 'Unknown' },
    ],
    initialState: {
      columnPinning: {
        start: ['name', 'status', 'team', 'points'],
        end: ['owner'],
      },
    },
  })

  expect(
    resolveGridColumnLayout(current, captureGridColumnLayout(previous))
      ?.columnPinning,
  ).toEqual({ start: ['team', 'status', 'name'], end: ['owner', 'points'] })
})

test('saved widths yield to the current defaults of fixed-width columns', () => {
  const previous = createGridTable(options)

  previous.setColumnSizing({ name: 275, team: 260, points: 140 })

  const saved = captureGridColumnLayout(previous)

  const current = createGridTable({
    ...options,
    columns: [
      { accessorKey: 'name', enableResizing: false, size: 180 },
      { accessorKey: 'team', enableResizing: false, size: 120, maxSize: 160 },
      { accessorKey: 'points' },
    ],
    initialState: { columnSizing: { team: 185 } },
  })

  const layout = resolveGridColumnLayout(current, saved)

  expect(layout?.columnSizing).toEqual({ team: 160, points: 140 })
  current.setColumnSizing(layout?.columnSizing ?? {})
  expect(getGridColumnSteps(current, 'name', 'resize')).toEqual({})
  expect(current.getColumn('name')?.getSize()).toBe(180)
  expect(current.getColumn('team')?.getSize()).toBe(160)
  expect(current.getColumn('points')?.getSize()).toBe(140)
})

test('saved layouts ignore malformed overrides and duplicate pin entries', () => {
  const table = createGridTable(options)

  expect(
    resolveGridColumnLayout(table, { version: 2, layout: {} }),
  ).toBeUndefined()

  expect(
    resolveGridColumnLayout(table, { version: 1, layout: [] }),
  ).toBeUndefined()

  expect(
    resolveGridColumnLayout(table, {
      version: 1,
      knownColumnIds: ['name', 42],
      layout: {
        columnOrder: ['team', 'missing', 'team', 2],
        columnVisibility: { name: 'false', points: false },
        columnSizing: { name: Number.NaN, team: -1, points: 120 },
        columnPinning: { start: ['name', 'name'], end: ['name', 'team'] },
      },
    }),
  ).toEqual({
    columnOrder: ['team'],
    columnVisibility: { points: false },
    columnSizing: { points: 120 },
    columnPinning: { start: ['name'], end: ['team'] },
  })
})

test('CSV export follows visible column order and can include filtered or selected rows beyond the page', () => {
  const table = createGridTable({
    ...options,
    initialState: { pagination: { pageIndex: 0, pageSize: 1 } },
  })

  table.getColumn('team')?.toggleVisibility(false)
  table.getColumn('points')?.pin('start')
  table.setSorting([{ id: 'points', desc: true }])
  table.getRow('a').toggleSelected()
  table.getRow('c').toggleSelected()
  expect(exportGridCsv(table)).toBe('points,name\r\n7,Cas\r\n')
  expect(exportGridCsv(table, { rows: 'filtered' })).toBe(
    'points,name\r\n7,Cas\r\n3,Bob\r\n2,Ada\r\n',
  )

  expect(exportGridCsv(table, { rows: 'selected' })).toBe(
    'points,name\r\n2,Ada\r\n7,Cas\r\n',
  )

  table.setGlobalFilter('Bob')
  expect(exportGridCsv(table, { rows: 'filtered' })).toBe(
    'points,name\r\n3,Bob\r\n',
  )

  expect(exportGridCsv(table, { rows: 'selected' })).toBe(
    'points,name\r\n2,Ada\r\n7,Cas\r\n',
  )
})

test('CSV export accepts ordered row IDs independent of the visible page and filter', async () => {
  const table = createGridTable({
    ...options,
    initialState: { pagination: { pageIndex: 0, pageSize: 1 } },
  })

  table.setGlobalFilter('Bob')

  const rowIds = ['c', 'missing', 'a', 'c', 'toString']
  const exportOptions = { rows: rowIds, columnIds: ['name'] }
  const expected = 'name\r\nCas\r\nAda\r\n'

  expect(exportGridCsv(table, exportOptions)).toBe(expected)
  expect(exportGridCsv(table, { ...exportOptions, rows: [] })).toBe('name\r\n')

  const stream = streamGridCsv(table, exportOptions)

  rowIds.reverse()
  table.setGlobalFilter('Cas')
  expect(await new Response(stream).text()).toBe(expected)
})

test('filtered record CSV exports sorted records inside collapsed groups', async () => {
  const table = createGridTable({
    ...options,
    initialState: {
      grouping: ['team'],
      sorting: [{ id: 'name', desc: true }],
      pagination: { pageIndex: 0, pageSize: 1 },
    },
  })

  table.setGlobalFilter('Design')

  const group = table.getRowModel().rows[0]

  expect(group?.getIsGrouped()).toBe(true)
  expect(group?.getIsExpanded()).toBe(false)

  const exportOptions = {
    rows: 'filtered-records' as const,
    columnIds: ['name'],
  }

  const expected = 'name\r\nBob\r\nAda\r\n'

  expect(exportGridCsv(table, exportOptions)).toBe(expected)
  expect(await new Response(streamGridCsv(table, exportOptions)).text()).toBe(
    expected,
  )
})

test('filtered record CSV includes actual parent and child records in a collapsed tree', () => {
  type Item = { id: string; name: string; children?: Item[] }

  const table = createGridTable<Item>({
    data: [
      { id: 'root', name: 'Parent', children: [{ id: 'leaf', name: 'Child' }] },
    ],
    columns: [{ accessorKey: 'name' }],
    getRowId: (row) => row.id,
    getSubRows: (row) => row.children,
  })

  expect(exportGridCsv(table)).toBe('name\r\nParent\r\n')
  expect(exportGridCsv(table, { rows: 'filtered-records' })).toBe(
    'name\r\nParent\r\nChild\r\n',
  )
})

test('CSV column allowlists keep visible accessor columns in grid order', () => {
  const table = createGridTable({
    ...options,
    columns: [...options.columns, { id: 'actions', header: 'Actions' }],
    initialState: {
      columnVisibility: { team: false },
      columnPinning: { start: ['points'], end: [] },
    },
  })

  const columnIds = ['name', 'points', 'team', 'actions', 'missing', 'name']

  expect(exportGridCsv(table, { columnIds })).toBe(
    'points,name\r\n2,Ada\r\n3,Bob\r\n7,Cas\r\n',
  )

  expect(exportGridCsv(table, { columnIds: ['name'] })).toBe(
    'name\r\nAda\r\nBob\r\nCas\r\n',
  )

  expect(exportGridCsv(table, { columnIds: [] })).toBe('')
  expect(
    exportGridCsv(table, { columnIds: ['team', 'actions', 'missing'] }),
  ).toBe('')
})

test('CSV can explicitly order accessor columns and include hidden fields', async () => {
  const table = createGridTable({
    ...options,
    columns: [...options.columns, { id: 'actions', header: 'Actions' }],
    initialState: { columnVisibility: { team: false } },
  })

  const orderedColumnIds = ['team', 'actions', 'missing', 'name', 'team']
  const exportOptions = { rows: ['a'] as const, orderedColumnIds }
  const expected = 'team,name\r\nDesign,Ada\r\n'

  expect(exportGridCsv(table, exportOptions)).toBe(expected)
  expect(exportGridCsv(table, { ...exportOptions, columnIds: ['name'] })).toBe(
    'name\r\nAda\r\n',
  )

  const stream = streamGridCsv(table, exportOptions)

  orderedColumnIds.reverse()
  expect(await new Response(stream).text()).toBe(expected)
})

test('displayed CSV includes retained pinned rows in display order without duplicates', () => {
  const table = createGridTable({
    ...options,
    keepPinnedRows: true,
    initialState: {
      pagination: { pageIndex: 0, pageSize: 2 },
      rowPinning: { top: ['c'], bottom: ['a'] },
    },
  })

  table.getColumn('team')?.toggleVisibility(false)
  table.getColumn('points')?.toggleVisibility(false)

  expect(exportGridCsv(table)).toBe('name\r\nAda\r\nBob\r\n')
  expect(exportGridCsv(table, { rows: 'displayed' })).toBe(
    'name\r\nCas\r\nBob\r\nAda\r\n',
  )

  table.setGlobalFilter('Bob')
  expect(exportGridCsv(table, { rows: 'displayed' })).toBe(
    'name\r\nCas\r\nBob\r\nAda\r\n',
  )
})

test('CSV export quotes fields and treats formula-like strings as text', () => {
  const table = createGridTable({
    data: [
      { name: 'Comma, "quote"\nnewline', points: -10 },
      { name: '=SUM(1,2)', points: 0 },
      { name: '  +123', points: 4 },
    ],
    columns: [{ accessorKey: 'name' }, { accessorKey: 'points' }],
  })

  expect(
    exportGridCsv(table, {
      formatHeader: (column) => (column.id === 'name' ? 'Full name' : 'Points'),
      formatValue: (value) =>
        typeof value === 'number' ? value : String(value),
    }),
  ).toBe(
    'Full name,Points\r\n"Comma, ""quote""\nnewline",-10\r\n"\'=SUM(1,2)",0\r\n\'  +123,4\r\n',
  )
})

test('CSV streaming captures selected rows and column order and formats on demand', async () => {
  const table = createGridTable(options)

  table.getRow('a').toggleSelected()
  table.getRow('c').toggleSelected()

  const values: unknown[] = []
  const exportOptions = {
    rows: 'selected' as const,
    formatValue: (value: unknown) => {
      values.push(value)
      return value === 'Ada' ? 'Adá, café' : String(value)
    },
  }

  const expected = exportGridCsv(table, exportOptions)

  values.length = 0

  const stream = streamGridCsv(table, exportOptions)

  table.setRowSelection({})
  table.getColumn('team')?.toggleVisibility(false)
  await Promise.resolve()
  expect(values).toEqual([])
  expect(await new Response(stream).text()).toBe(expected)
  expect(values).toHaveLength(6)
})

test('CSV streaming rejects a schema replacement between records', async () => {
  const table = createGridTable(options)
  const reader = streamGridCsv(table).getReader()

  expect((await reader.read()).done).toBe(false)
  table.setOptions((previous) => ({
    ...previous,
    columns: [{ id: 'name', accessorFn: () => 'Wrong name' }],
  }))

  await expect(reader.read()).rejects.toThrow(
    'Grid column definitions changed during CSV export',
  )
})

test('cancelling a CSV stream stops formatting later records', async () => {
  const table = createGridTable(options)
  const values: unknown[] = []
  const reader = streamGridCsv(table, {
    formatValue: (value) => {
      values.push(value)
      return String(value)
    },
  }).getReader()

  expect((await reader.read()).done).toBe(false)
  expect(values).toEqual([])
  expect((await reader.read()).done).toBe(false)
  await reader.cancel()
  expect((await reader.read()).done).toBe(true)
  expect(values).toHaveLength(3)
  expect(
    await new Response(streamGridCsv(table, { columnIds: [] })).text(),
  ).toBe('')
})

test('CSV progress counts generated data rows using the captured total', async () => {
  const table = createGridTable(options)
  const progress: { generatedRows: number; totalRows: number }[] = []
  const ids = ['b', 'a']
  const stream = streamGridCsv(table, {
    rows: ids,
    onProgress: (value) => progress.push(value),
  })

  ids.pop()
  expect(progress).toEqual([])
  await new Response(stream).text()
  expect(progress).toEqual([
    { generatedRows: 0, totalRows: 2 },
    { generatedRows: 1, totalRows: 2 },
    { generatedRows: 2, totalRows: 2 },
  ])
})

test('aborting a CSV signal rejects reads and stops formatting', async () => {
  const controller = new AbortController()
  const reason = new Error('Export canceled by caller')
  const values: unknown[] = []
  const reader = streamGridCsv(createGridTable(options), {
    signal: controller.signal,
    formatValue(value) {
      values.push(value)
      return String(value)
    },
  }).getReader()

  expect((await reader.read()).done).toBe(false)
  controller.abort(reason)
  await expect(reader.read()).rejects.toBe(reason)
  expect(values).toEqual([])

  const aborted = streamGridCsv(createGridTable(options), {
    signal: controller.signal,
  }).getReader()

  await expect(aborted.read()).rejects.toBe(reason)
})

test('a CSV formatter can abort the stream before its record is delivered', async () => {
  const controller = new AbortController()
  const reason = new Error('Cancel during formatting')
  const reader = streamGridCsv(createGridTable(options), {
    signal: controller.signal,
    formatHeader(column) {
      controller.abort(reason)
      return column.id
    },
  }).getReader()

  await expect(reader.read()).rejects.toBe(reason)
})

test('page selection changes only expanded rows actually on that page', () => {
  type RecordRow = { id: string; children?: RecordRow[] }
  const data: RecordRow[] = [
    { id: 'parent', children: [{ id: 'child' }] },
    { id: 'other' },
  ]

  const table = createGridTable({
    data,
    columns: [{ accessorKey: 'id' }],
    getRowId: (row) => row.id,
    getSubRows: (row) => row.children,
    initialState: {
      expanded: true,
      pagination: { pageIndex: 0, pageSize: 1 },
      rowSelection: { 'earlier-response': true },
    },
  })

  expect(table.getRowModel().rows.map((row) => row.id)).toEqual(['parent'])
  getGridPageSelection(table).setChecked(true)
  expect(table.store.get().rowSelection).toEqual({
    'earlier-response': true,
    parent: true,
  })

  expect(getGridPageSelection(table).checked).toBe(true)
  table.nextPage()
  expect(table.getRowModel().rows.map((row) => row.id)).toEqual(['child'])
  expect(getGridPageSelection(table).checked).toBe(false)
  getGridPageSelection(table).setChecked(true)
  expect(table.store.get().rowSelection).toEqual({
    'earlier-response': true,
    parent: true,
    child: true,
  })
})

test('retained page selection actions use the current page and eligibility', () => {
  const table = createGridTable({
    ...options,
    manualPagination: true,
    data: [{ id: 'a', name: 'Ada', team: 'Design', points: 1 }],
    initialState: { rowSelection: { outside: true } },
  })

  const page = getGridPageSelection(table)

  table.setOptions((previous) => ({
    ...previous,
    data: [
      { id: 'b', name: 'Bea', team: 'Ops', points: 2 },
      { id: 'c', name: 'Cam', team: 'Ops', points: 3 },
    ],
    enableRowSelection: (row) => row.id === 'b',
  }))

  page.setChecked(true)
  expect(table.store.get().rowSelection).toEqual({ outside: true, b: true })
  page.setChecked(false)
  expect(table.store.get().rowSelection).toEqual({ outside: true })
})

test('mixed page selection preserves single-select and off-page row IDs', () => {
  const table = createGridTable({
    ...options,
    enableMultiRowSelection: (row) => row.id !== 'b',
    initialState: { rowSelection: { a: true, b: true, outside: true } },
  })

  expect(getGridPageSelection(table).indeterminate).toBe(true)
  getGridPageSelection(table).setChecked(false)
  expect(table.store.get().rowSelection).toEqual({ b: true, outside: true })
  expect(getGridPageSelection(table).indeterminate).toBe(false)
})

test('body column windows account for uneven widths and preserve a focused column outside the viewport', () => {
  const widths = [0, 40, 110, 200, 240, 300]

  expect(columnWindow(widths, 110, 200, 0)).toEqual({ first: 2, end: 3 })
  expect(columnWindow(widths, 110, 200, 1)).toEqual({ first: 1, end: 4 })
  expect(columnTracks(widths, { first: 2, end: 3 }, 0)).toEqual([
    { index: 0 },
    { key: 1, gap: 70 },
    { index: 2 },
    { key: 3, gap: 100 },
  ])

  expect(columnTracks(widths, { first: 1, end: 2 }, 4)).toEqual([
    { key: 0, gap: 40 },
    { index: 1 },
    { key: 2, gap: 130 },
    { index: 4 },
  ])
})

test('empty state distinguishes empty data, filtered results, and an out-of-range page', () => {
  const empty = createGridTable({ ...options, data: [] })

  expect(getGridEmptyState(empty)?.reason).toBe('empty')

  const filtered = createGridTable({
    ...options,
    data: [],
    manualFiltering: true,
    initialState: {
      globalFilter: 'missing',
      columnFilters: [{ id: 'team', value: 'Ops' }],
      rowSelection: { a: true },
    },
  })

  const noMatches = getGridEmptyState(filtered)

  expect(noMatches?.reason).toBe('filtered')

  if (noMatches?.reason !== 'filtered') {
    throw new Error('Expected a filter recovery action')
  }

  noMatches.clearFilters()
  expect(filtered.store.get().globalFilter).toBeUndefined()
  expect(filtered.store.get().columnFilters).toEqual([])
  expect(filtered.store.get().rowSelection).toEqual({ a: true })

  const paged = createGridTable({
    ...options,
    initialState: { pagination: { pageIndex: 4, pageSize: 1 } },
  })

  const missingPage = getGridEmptyState(paged)

  expect(missingPage?.reason).toBe('page')

  if (missingPage?.reason !== 'page') {
    throw new Error('Expected page recovery')
  }

  missingPage.firstPage()
  expect(paged.store.get().pagination.pageIndex).toBe(0)
  expect(getGridEmptyState(paged)).toBeUndefined()
})

test('active column controls clear independently and can clear a filter after its column is shown', () => {
  const table = createGridTable({
    ...options,
    manualFiltering: true,
    manualPagination: true,
    initialState: {
      columnVisibility: { team: false },
      columnFilters: [
        { id: 'team', value: 'Design' },
        { id: 'name', value: 'Ada' },
      ],
      globalFilter: 'People',
      pagination: { pageIndex: 2, pageSize: 1 },
    },
  })

  const active = getGridActiveColumnFilters(table)
  const hidden = getGridHiddenFilters(table)

  expect(active.map(({ columnId, hidden }) => [columnId, hidden])).toEqual([
    ['team', true],
    ['name', false],
  ])

  table.getColumn('team')?.toggleVisibility(true)
  hidden[0]?.clear()
  expect(table.store.get().columnFilters).toHaveLength(2)
  active[0]?.clear()
  expect(table.store.get().columnFilters).toEqual([
    { id: 'name', value: 'Ada' },
  ])

  expect(table.store.get().globalFilter).toBe('People')
  expect(table.store.get().pagination.pageIndex).toBe(0)
})

test('headless filters reset controlled paging without losing the other filters', () => {
  let pagination = { pageIndex: 3, pageSize: 1 }

  const table = createGridTable({
    ...options,
    manualPagination: true,
    manualFiltering: true,
    state: { pagination },
    initialState: { rowSelection: { a: true } },
    onPaginationChange(update) {
      pagination = typeof update === 'function' ? update(pagination) : update
    },
  })

  getGridFilters(table).setSearch('Ada')
  expect(pagination).toEqual({ pageIndex: 0, pageSize: 1 })
  expect(getGridFilters(table).search).toBe('Ada')
  pagination = { pageIndex: 2, pageSize: 1 }
  table.setOptions((previous) => ({ ...previous, state: { pagination } }))
  getGridColumnFilter(table, 'team')?.setValue('Design')
  expect(pagination.pageIndex).toBe(0)
  expect(getGridColumnFilter(table, 'team')?.value).toBe('Design')
  expect(getGridFilters(table).search).toBe('Ada')
  getGridFilters(table).clear()
  expect(getGridFilters(table).active).toBe(false)
  expect(getGridColumnFilter(table, 'team')?.value).toBeUndefined()
  expect(table.store.get().rowSelection).toEqual({ a: true })
})

test('clear search preserves column filters and only resets paging when search is applied', () => {
  const table = createGridTable({
    ...options,
    manualPagination: true,
    manualFiltering: true,
    initialState: {
      columnFilters: [{ id: 'team', value: 'Design' }],
      globalFilter: false,
      pagination: { pageIndex: 2, pageSize: 1 },
    },
  })

  const filters = getGridFilters(table)

  expect(filters.hasSearch).toBe(true)
  expect(filters.hasColumnFilters).toBe(true)
  filters.clearSearch()
  expect(table.store.get().globalFilter).toBeUndefined()
  expect(table.store.get().columnFilters).toEqual([
    { id: 'team', value: 'Design' },
  ])

  expect(table.store.get().pagination.pageIndex).toBe(0)
  table.setPageIndex(2)
  filters.clearSearch()
  expect(table.store.get().pagination.pageIndex).toBe(2)
})

test('retained search commands honor changed permissions and can still clear search', () => {
  const table = createGridTable({
    ...options,
    manualPagination: true,
    manualFiltering: true,
    initialState: {
      globalFilter: 'Ada',
      pagination: { pageIndex: 2, pageSize: 1 },
    },
  })

  const filters = getGridFilters(table)

  expect(filters.canSearch).toBe(true)
  table.setOptions((previous) => ({ ...previous, enableGlobalFilter: false }))
  expect(getGridFilters(table).canSearch).toBe(false)
  filters.setSearch('Bob')
  expect(table.store.get().globalFilter).toBe('Ada')
  expect(table.store.get().pagination.pageIndex).toBe(2)
  filters.clear()
  expect(table.store.get().globalFilter).toBeUndefined()
  expect(table.store.get().pagination.pageIndex).toBe(0)
})

test('manual search recognizes typed filters that a server can treat as active', () => {
  const table = createGridTable({
    ...options,
    data: [],
    manualFiltering: true,
  })

  for (const value of [false, 0]) {
    getGridFilters(table).setSearch(value)
    expect(getGridFilters(table).search).toBe(value)
    expect(getGridFilters(table).active).toBe(true)
    expect(getGridEmptyState(table)?.reason).toBe('filtered')
  }

  for (const value of ['', null, undefined]) {
    getGridFilters(table).setSearch(value)
    expect(getGridFilters(table).active).toBe(false)
    expect(getGridEmptyState(table)?.reason).toBe('empty')
  }
})

test('server empty-state recovery honors explicit page counts', () => {
  const table = createGridTable({
    ...options,
    data: [],
    manualPagination: true,
    manualFiltering: true,
    pageCount: 0,
    initialState: { pagination: { pageIndex: 2, pageSize: 10 } },
  })

  expect(getGridEmptyState(table)?.reason).toBe('empty')
  table.setGlobalFilter('No matching people')
  expect(getGridEmptyState(table)?.reason).toBe('filtered')
  table.setOptions((previous) => ({ ...previous, pageCount: 2 }))
  expect(getGridEmptyState(table)?.reason).toBe('page')
  table.setOptions((previous) => ({ ...previous, pageCount: -1 }))
  expect(getGridEmptyState(table)?.reason).toBe('page')
})

test('a retained pin does not hide recovery for an empty page', () => {
  const table = createGridTable({
    ...options,
    autoResetPageIndex: false,
    keepPinnedRows: true,
    initialState: {
      pagination: { pageIndex: 6, pageSize: 1 },
      rowPinning: { top: ['a'], bottom: [] },
    },
  })

  expect(table.getTopRows().map((row) => row.id)).toEqual(['a'])

  const empty = getGridEmptyState(table)
  const lastPage = empty?.reason === 'page' ? empty.lastPage : undefined

  expect(lastPage).toBeDefined()
  lastPage?.()
  expect(getGridPagination(table).page).toBe(3)
  expect(getGridEmptyState(table)).toBeUndefined()
  table.setPageIndex(0)
  expect(table.getCenterRows()).toEqual([])
  expect(getGridEmptyState(table)).toBeUndefined()
})

test('empty-page recovery reads the latest known total when invoked', () => {
  const table = createGridTable({
    ...options,
    data: [],
    manualPagination: true,
    pageCount: 4,
    initialState: { pagination: { pageIndex: 6, pageSize: 10 } },
  })

  const empty = getGridEmptyState(table)
  const lastPage = empty?.reason === 'page' ? empty.lastPage : undefined

  expect(lastPage).toBeDefined()
  table.setOptions((previous) => ({ ...previous, pageCount: 2 }))
  lastPage?.()
  expect(getGridPagination(table).page).toBe(2)
  table.setOptions((previous) => ({ ...previous, pageCount: -1 }))
  expect(getGridEmptyState(table)).toMatchObject({
    reason: 'page',
    lastPage: undefined,
  })
})

test('pagination recovers after a known total shrinks and bounds a stale next cursor', () => {
  const table = createGridTable({
    ...options,
    manualPagination: true,
    rowCount: 13,
    initialState: { pagination: { pageIndex: 4, pageSize: 10 } },
  })

  const paging = getGridPagination(table, { hasNextPage: true })

  expect(paging.canNext).toBe(false)
  paging.next()
  expect(getGridPagination(table).page).toBe(5)
  paging.previous()
  expect(getGridPagination(table).page).toBe(2)
  expect(getGridPagination(table, { hasNextPage: true }).canNext).toBe(false)

  table.setOptions((previous) => ({ ...previous, rowCount: 0 }))
  getGridPagination(table).previous()
  expect(getGridPagination(table).page).toBe(1)
  expect(getGridPagination(table).canPrevious).toBe(false)
})

test('grid result changes compare the requested view without resetting on equivalent state', () => {
  const view = {
    pagination: { pageIndex: 0, pageSize: 25 },
    sorting: [{ id: 'name', desc: false }],
    columnFilters: [{ id: 'team', value: ['Design', 'Ops'] }],
    globalFilter: 'Ada',
  }

  const same = {
    ...view,
    sorting: [{ id: 'name', desc: false }],
    columnFilters: [{ id: 'team', value: ['Design', 'Ops'] }],
  }

  expect(gridResultViewChanged(view, same, true)).toBe(false)
  expect(
    gridResultViewChanged(view, { ...same, globalFilter: 'Bob' }, true),
  ).toBe(true)

  expect(
    gridResultViewChanged(
      view,
      { ...same, sorting: [{ id: 'name', desc: true }] },
      true,
    ),
  ).toBe(true)

  expect(
    gridResultViewChanged(view, { ...same, columnFilters: [] }, false),
  ).toBe(false)

  expect(
    gridResultViewChanged(
      view,
      {
        ...same,
        pagination: { pageIndex: 1, pageSize: 25 },
      },
      false,
    ),
  ).toBe(true)
})

test('row page lookup follows sort and filter order and respects retained pins', () => {
  const table = createGridTable({
    ...options,
    keepPinnedRows: true,
    initialState: { pagination: { pageIndex: 0, pageSize: 1 } },
  })

  expect(getGridRowPage(table, 'c')).toBe(3)
  table.setSorting([{ id: 'points', desc: true }])
  expect(getGridRowPage(table, 'c')).toBe(1)
  table.setGlobalFilter('Bob')
  expect(getGridRowPage(table, 'c')).toBeUndefined()
  expect(getGridRowPage(table, 'b')).toBe(1)
  table.getRow('c').pin('top')
  expect(getGridRowPage(table, 'c')).toBe(1)
  table.setOptions((current) => ({ ...current, manualPagination: true }))
  expect(getGridRowPage(table, 'b')).toBeUndefined()
})

test('expanding ancestors opens the entire available path without opening other branches', () => {
  type TreeItem = { id: string; children?: TreeItem[] }

  const table = createGridTable<TreeItem>({
    data: [
      {
        id: 'root',
        children: [{ id: 'branch', children: [{ id: 'target' }] }],
      },
      { id: 'other', children: [{ id: 'unrelated' }] },
    ],
    columns: [{ accessorKey: 'id' }],
    getRowId: (row) => row.id,
    getSubRows: (row) => row.children,
    getRowCanExpand: (row) => row.id !== 'root' && row.subRows.length > 0,
  })

  expect(expandGridRowAncestors(table, 'target')).toBe(false)
  expect(table.store.get().expanded).toEqual({})
  expect(expandGridRowAncestors(table, 'missing')).toBe(false)
  table.setOptions((current) => ({
    ...current,
    getRowCanExpand: (row) => row.subRows.length > 0,
  }))

  expect(expandGridRowAncestors(table, 'target')).toBe(true)
  expect(table.store.get().expanded).toEqual({ root: true, branch: true })
  expect(table.getRowModel().rows.map(({ id }) => id)).toContain('target')
  table.setGlobalFilter('other')
  expect(expandGridRowAncestors(table, 'target')).toBe(false)
})

test('saved expansion restores only captured branches that still accept expansion', () => {
  type TreeRow = { id: string; children?: TreeRow[] }
  const original = [
    { id: 'open', children: [{ id: 'a' }] },
    { id: 'removed', children: [{ id: 'b' }] },
    { id: 'restricted', children: [{ id: 'c' }] },
  ]

  const treeOptions: DataGridOptions<TreeRow> = {
    data: original,
    columns: [{ accessorKey: 'id' }],
    getRowId: (row) => row.id,
    getSubRows: (row) => row.children,
  }

  const table = createGridTable({
    ...treeOptions,
    initialState: { expanded: true },
  })

  const saved = captureGridExpansion(table)

  expect(saved.rowIds).toEqual(['open', 'removed', 'restricted'])

  const current = createGridTable({
    ...treeOptions,
    data: [original[0], original[2], { id: 'new', children: [{ id: 'd' }] }],
    getRowCanExpand: (row) => row.id !== 'restricted' && row.subRows.length > 0,
  })

  expect(resolveGridExpansion(current, saved)).toEqual({ open: true })
  expect(current.store.get().expanded).toEqual({})
  expect(
    resolveGridExpansion(current, { ...saved, version: 2 }),
  ).toBeUndefined()
})

test('row page lookup counts expanded descendants according to the pagination mode', () => {
  type TreeRow = { id: string; children?: TreeRow[] }
  const data: TreeRow[] = [
    { id: 'a', children: [{ id: 'child' }] },
    { id: 'b' },
  ]

  const table = createGridTable<TreeRow>({
    data,
    columns: [{ accessorKey: 'id' }],
    getRowId: (row) => row.id,
    getSubRows: (row) => row.children,
    initialState: { pagination: { pageIndex: 0, pageSize: 1 } },
  })

  expect(getGridRowPage(table, 'child')).toBeUndefined()
  table.setExpanded({ a: true })
  expect(getGridRowPage(table, 'child')).toBe(2)
  table.setOptions((current) => ({ ...current, paginateExpandedRows: false }))
  expect(getGridRowPage(table, 'child')).toBe(1)
  expect(getGridRowPage(table, 'b')).toBe(2)
})

test('pagination bindings validate destinations and support server cursors', () => {
  const table = createGridTable({
    ...options,
    manualPagination: true,
    rowCount: 32,
    initialState: { pagination: { pageIndex: 1, pageSize: 10 } },
  })

  const known = getGridPagination(table)

  expect(known.pageCount).toBe(4)
  expect(known.page).toBe(2)
  known.goToPage(5)
  known.goToPage(1.5)
  expect(getGridPagination(table).page).toBe(2)
  known.goToPage(4)
  expect(getGridPagination(table).page).toBe(4)
  expect(getGridPagination(table).canNext).toBe(false)

  table.setOptions((previous) => ({
    ...previous,
    rowCount: undefined,
    pageCount: -1,
  }))

  const cursor = getGridPagination(table, { hasNextPage: false })

  expect(cursor.pageCount).toBeUndefined()
  expect(cursor.canPrevious).toBe(true)
  cursor.next()
  cursor.goToPage(5)
  expect(getGridPagination(table).page).toBe(4)
  getGridPagination(table, { hasNextPage: true }).next()
  expect(getGridPagination(table).page).toBe(5)

  const loading = getGridPagination(table, {
    disabled: true,
    hasNextPage: true,
  })

  expect(loading.disabled).toBe(true)
  loading.previous()
  loading.setPageSize(5)
  expect(getGridPagination(table).page).toBe(5)
  expect(getGridPagination(table).pageSize).toBe(10)
})

test('retained pagination actions respect new totals and cannot reuse a cursor on the next page', () => {
  const table = createGridTable({
    ...options,
    manualPagination: true,
    rowCount: 30,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
  })

  const paging = getGridPagination(table)

  table.setOptions((previous) => ({ ...previous, rowCount: 20 }))
  paging.goToPage(3)
  expect(table.store.get().pagination.pageIndex).toBe(0)
  paging.next()
  paging.next()
  expect(table.store.get().pagination.pageIndex).toBe(1)
  paging.previous()
  expect(table.store.get().pagination.pageIndex).toBe(0)

  table.setOptions((previous) => ({ ...previous, pageCount: -1 }))

  const cursor = getGridPagination(table, { hasNextPage: true })

  cursor.next()
  cursor.next()
  expect(table.store.get().pagination.pageIndex).toBe(1)
  getGridPagination(table, { hasNextPage: true }).next()
  expect(table.store.get().pagination.pageIndex).toBe(2)
})

test('row and bulk selection bindings preserve mixed and unloaded selection state', () => {
  type RecordRow = { id: string; children?: RecordRow[] }

  const data: RecordRow[] = [
    { id: 'parent', children: [{ id: 'child-a' }, { id: 'child-b' }] },
  ]

  const table = createGridTable({
    data,
    columns: [{ accessorKey: 'id' }],
    getRowId: (row) => row.id,
    getSubRows: (row) => row.children,
    enableRowSelection: (row) => row.id !== 'parent',
    initialState: {
      rowSelection: { 'child-a': true, remote: true, ignored: false },
    },
  })

  const parent = table.getRow('parent')
  const parentSelection = getGridRowSelection(parent)

  expect(parentSelection.checked).toBe(false)
  expect(parentSelection.indeterminate).toBe(true)
  expect(parentSelection.disabled).toBe(true)
  parentSelection.setChecked(true)
  expect(getGridRowSelection(parent).checked).toBe(false)
  getGridRowSelection(table.getRow('child-b')).setChecked(true)

  const selection = getGridSelection(table)

  expect(selection.ids).toEqual(['child-a', 'remote', 'child-b'])
  expect(selection.getLoadedRows().map((row) => row.id)).toEqual([
    'child-a',
    'child-b',
  ])

  selection.clear()
  expect(getGridSelection(table).ids).toEqual([])
})

test('displayed selection includes retained pins and excludes other pages and unloaded IDs', () => {
  const table = createGridTable({
    ...options,
    keepPinnedRows: true,
    initialState: {
      pagination: { pageIndex: 0, pageSize: 1 },
      rowSelection: { a: true, b: true, c: true, remote: true },
      rowPinning: { top: ['c'], bottom: [] },
    },
  })

  expect(getGridSelection(table).getDisplayedIds()).toEqual(['c', 'a'])
  expect(getGridSelection(table).getUnloadedIds()).toEqual(['remote'])

  const clearDisplayed = getGridSelection(table).clearDisplayed

  table.setGlobalFilter('Bob')
  expect(getGridSelection(table).getDisplayedIds()).toEqual(['c', 'b'])
  expect(getGridSelection(table).getUnloadedIds()).toEqual(['remote'])
  expect(getGridSelection(table).ids).toEqual(['a', 'b', 'c', 'remote'])
  clearDisplayed()
  expect(getGridSelection(table).ids).toEqual(['a', 'remote'])
  clearDisplayed()
  expect(getGridSelection(table).ids).toEqual(['a', 'remote'])
})

test('scoped selection clearing preserves newer selections and clears unloaded IDs', () => {
  const table = createGridTable({
    ...options,
    initialState: { rowSelection: { a: true, remote: true } },
  })

  const original = getGridSelection(table)

  table.setRowSelection((current) => ({ ...current, b: true }))
  original.clearIds(['remote'], { ifUnchanged: true })
  expect(getGridSelection(table).ids).toEqual(['a', 'remote', 'b'])

  getGridSelection(table).clearIds(['remote', 'missing'], { ifUnchanged: true })
  expect(getGridSelection(table).ids).toEqual(['a', 'b'])
  original.clearIds(['a'])
  expect(getGridSelection(table).ids).toEqual(['b'])
})

test('all-matching selection projects loaded IDs and preserves unloaded exceptions', () => {
  const exclusions = new Set(['off-page', 'b'])
  const selection = getGridMatchingSelection(
    ['a', 'b', '__proto__'],
    exclusions,
  )

  expect(Object.keys(selection.rowSelection)).toEqual(['a', '__proto__'])
  expect(selection.updateExclusions((current) => current)).toBe(exclusions)
  expect(
    selection.updateExclusions({ ...selection.rowSelection, foreign: true }),
  ).toBe(exclusions)

  expect(selection.updateExclusions({ b: true, foreign: true })).toEqual(
    new Set(['off-page', 'a', '__proto__']),
  )

  expect(
    selection.updateExclusions((current) => ({ ...current, b: true })),
  ).toEqual(new Set(['off-page']))

  expect(exclusions).toEqual(new Set(['off-page', 'b']))
})

test('range selection follows pinned display order and preserves selection beyond the range', () => {
  const table = createGridTable({
    ...options,
    keepPinnedRows: true,
    enableRowSelection: (row) => row.id !== 'a',
    initialState: {
      rowSelection: { remote: true },
      pagination: { pageIndex: 0, pageSize: 2 },
      rowPinning: { top: ['c'], bottom: [] },
    },
  })

  expect(setGridRowRangeSelected(table, 'b', 'c')).toBe(true)
  expect(table.store.get().rowSelection).toEqual({
    remote: true,
    c: true,
    b: true,
  })

  expect(setGridRowRangeSelected(table, 'c', 'remote', false)).toBe(false)
  expect(setGridRowRangeSelected(table, 'c', 'b', false)).toBe(true)
  expect(table.store.get().rowSelection).toEqual({ remote: true })
  expect(setGridRowRangeSelected(table, 'a', 'a')).toBe(false)
})

test('retained row controls honor replacement permissions and ignore removed rows', () => {
  const table = createGridTable({
    ...options,
    enableRowSelection: (row) => row.original.team === 'Design',
    getRowCanExpand: (row) => row.original.team === 'Design',
  })

  const a = table.getRow('a')
  const b = table.getRow('b')
  const chooseA = getGridRowSelection(a)
  const expandA = getGridRowExpansion(a)
  const chooseB = getGridRowSelection(b)
  const expandB = getGridRowExpansion(b)

  table.setOptions((previous) => ({
    ...previous,
    data: [{ ...a.original, team: 'Ops' }],
  }))

  chooseA.setChecked(true)
  expandA?.setExpanded(true)
  chooseB.setChecked(true)
  expandB?.setExpanded(true)
  expect(table.store.get().rowSelection).toEqual({})
  expect(table.store.get().expanded).toEqual({})

  table.setOptions((previous) => ({ ...previous, data: [a.original] }))
  chooseA.setChecked(true)
  expandA?.setExpanded(true)
  expect(table.store.get().rowSelection).toEqual({ a: true })
  expect(table.store.get().expanded).toEqual({ a: true })
})

test('a retained row moves across pinned edges without losing its selection', () => {
  const table = createGridTable({
    ...options,
    keepPinnedRows: true,
    enableRowPinning: (row) => row.id !== 'b',
    initialState: { rowSelection: { a: true } },
  })

  const row = table.getRow('a')
  const pinning = getGridRowPinning(row)

  expect(pinning?.position).toBe(false)
  expect(getGridRowPinning(table.getRow('b'))).toBeUndefined()
  pinning?.setPosition('top')
  table.setGlobalFilter('Cas')
  expect(table.getTopRows().map(({ id }) => id)).toEqual(['a'])
  getGridRowPinning(table.getTopRows()[0])?.setPosition('bottom')
  expect(table.getTopRows()).toEqual([])
  expect(table.getBottomRows().map(({ id }) => id)).toEqual(['a'])
  expect(table.store.get().rowSelection).toEqual({ a: true })
  getGridRowPinning(table.getBottomRows()[0])?.setPosition(false)
  expect(table.getBottomRows()).toEqual([])
  expect(table.getCenterRows().map(({ id }) => id)).toEqual(['c'])
})

test('saved row pins preserve edge order, including loaded rows hidden by filters', () => {
  const original = createGridTable({
    ...options,
    initialState: { rowPinning: { top: ['c', 'a'], bottom: ['b'] } },
  })

  const saved = captureGridRowPinning(original)

  original.setRowPinning({ top: [], bottom: [] })

  const table = createGridTable({
    ...options,
    enableRowPinning: (row) => row.id !== 'b',
  })

  table.setGlobalFilter('Bob')
  expect(
    resolveGridRowPinning(table, {
      ...saved,
      top: [...saved.top, 'c', 'missing', 'toString'],
      bottom: [...saved.bottom, 'a'],
    }),
  ).toEqual({ top: ['c', 'a'], bottom: [] })

  expect(table.store.get().rowPinning).toEqual({ top: [], bottom: [] })
  expect(
    resolveGridRowPinning(table, { ...saved, bottom: null }),
  ).toBeUndefined()
})

test('controlled row pinning actions compose without reordering an unchanged pin', () => {
  let rowPinning = { top: ['b'], bottom: [] as string[] }
  const table = createGridTable({
    ...options,
    state: { rowPinning },
    onRowPinningChange(update) {
      rowPinning = typeof update === 'function' ? update(rowPinning) : update
    },
  })

  const a = getGridRowPinning(table.getRow('a'))
  const b = getGridRowPinning(table.getRow('b'))

  a?.setPosition('top')
  b?.setPosition('top')
  expect(rowPinning).toEqual({ top: ['b', 'a'], bottom: [] })
  a?.setPosition('bottom')
  expect(rowPinning).toEqual({ top: ['b'], bottom: ['a'] })
  a?.setPosition(false)
  expect(rowPinning).toEqual({ top: ['b'], bottom: [] })
  table.setOptions((previous) => ({
    ...previous,
    data: data.filter(({ id }) => id !== 'a'),
  }))

  a?.setPosition('top')
  expect(rowPinning).toEqual({ top: ['b'], bottom: [] })
})

test('column settings honor permissions and restore initial layout independently of filters', () => {
  const table = createGridTable({
    ...options,
    columns: [
      {
        accessorKey: 'name',
        enableHiding: false,
        enableGrouping: false,
        enablePinning: false,
      },
      ...options.columns.slice(1),
    ],
    initialState: { columnPinning: { start: ['team'], end: [] } },
  })

  const locked = getGridColumnSettings(table, 'name')
  const team = getGridColumnSettings(table, 'team')

  expect(locked?.setVisible).toBeUndefined()
  expect(locked?.toggleGrouping).toBeUndefined()
  expect(locked?.setPinned).toBeUndefined()
  expect(team?.pinned).toBe('start')
  team?.setPinned?.('end')
  team?.toggleGrouping?.()
  team?.setVisible?.(false)
  table.setGlobalFilter('Ada')
  expect(getGridColumnSettings(table, 'team')).toMatchObject({
    visible: false,
    grouped: true,
    pinned: 'end',
  })

  resetGridColumnSettings(table)
  expect(getGridColumnSettings(table, 'team')).toMatchObject({
    visible: true,
    grouped: false,
    pinned: 'start',
  })

  expect(table.store.get().globalFilter).toBe('Ada')
})

test('explicit column width changes are bounded and use replacement column permissions', () => {
  const table = createGridTable({
    ...options,
    columns: [
      { accessorKey: 'name', minSize: 60, maxSize: 300 },
      ...options.columns.slice(1),
    ],
  })

  const sizing = getGridColumnSettings(table, 'name')

  sizing?.setWidth?.(500)
  expect(getGridColumnSettings(table, 'name')?.width).toBe(300)
  sizing?.setWidth?.(NaN)
  expect(getGridColumnSettings(table, 'name')?.width).toBe(300)
  table.setOptions((previous) => ({
    ...previous,
    columns: [
      { accessorKey: 'name', minSize: 100, maxSize: 300 },
      ...options.columns.slice(1),
    ],
  }))

  sizing?.setWidth?.(50)
  expect(getGridColumnSettings(table, 'name')?.width).toBe(100)
  table.setOptions((previous) => ({
    ...previous,
    columns: [
      { accessorKey: 'name', enableResizing: false },
      ...options.columns.slice(1),
    ],
  }))

  sizing?.setWidth?.(200)
  expect(table.store.get().columnSizing).toEqual({ name: 100 })
})

test('resetting a column width restores its initial override and preserves other widths', () => {
  const table = createGridTable({
    ...options,
    initialState: { columnSizing: { name: 190 } },
  })

  expect(getGridColumnSettings(table, 'name')?.resetWidth).toBeUndefined()
  table.setColumnSizing({ name: 220, team: 140 })
  getGridColumnSettings(table, 'name')?.resetWidth?.()
  expect(table.store.get().columnSizing).toEqual({ name: 190, team: 140 })
  getGridColumnSettings(table, 'team')?.resetWidth?.()
  expect(table.store.get().columnSizing).toEqual({ name: 190 })
})

test('retained column settings recheck the permissions of a replacement column', () => {
  const table = createGridTable(options)

  table.setColumnSizing({ name: 200 })

  const settings = getGridColumnSettings(table, 'name')

  table.setOptions((current) => ({
    ...current,
    columns: [
      {
        accessorKey: 'name',
        enableHiding: false,
        enableResizing: false,
        enableGrouping: false,
        enablePinning: false,
      },
      ...options.columns.slice(1),
    ],
  }))

  settings?.setVisible?.(false)
  settings?.toggleGrouping?.()
  settings?.setPinned?.('end')
  settings?.resetWidth?.()
  expect(table.store.get().columnSizing).toEqual({ name: 200 })
  expect(getGridColumnSettings(table, 'name')).toMatchObject({
    visible: true,
    grouped: false,
    pinned: false,
  })
})

test('manual row moves report stable neighbors and wait for the controlled data owner', () => {
  const table = createGridTable(options)
  let proposed = data

  const steps = getGridRowSteps(table, 'a', (next, move) => {
    expect(move).toEqual({
      id: 'a',
      from: 0,
      to: 1,
      previousId: 'b',
      nextId: 'c',
      input: 'action',
    })

    proposed = next
  })

  expect(steps.earlier).toBeUndefined()
  steps.later?.()
  expect(table.getRowModel().rows.map(({ id }) => id)).toEqual(['a', 'b', 'c'])
  expect(proposed.map(({ id }) => id)).toEqual(['b', 'a', 'c'])
  table.setOptions((current) => ({ ...current, data: proposed }))
  expect(table.getRowModel().rows.map(({ id }) => id)).toEqual(['b', 'a', 'c'])
  table.setGlobalFilter('Ada')
  expect(getGridRowSteps(table, 'a', () => undefined)).toEqual({
    earlier: undefined,
    later: undefined,
  })
})

test('grid drop destinations resolve page row IDs to global order and preserve off-page neighbors', () => {
  expect.assertions(3)

  const pageData = [...data, { id: 'd', name: 'Dee', team: 'Ops', points: 5 }]
  const table = createGridTable({
    ...options,
    data: pageData,
    initialState: { pagination: { pageIndex: 1, pageSize: 2 } },
  })

  const [first, last] = table.getRowModel().rows

  expect([first.id, last.id]).toEqual(['c', 'd'])
  requestGridRowMove(table, last.id, first, 'pointer', (next, move) => {
    expect(next.map(({ id }) => id)).toEqual(['a', 'b', 'd', 'c'])
    expect(move).toEqual({
      id: 'd',
      from: 3,
      to: 2,
      previousId: 'b',
      nextId: 'c',
      input: 'pointer',
    })
  })
})

test('manual row policy skips denied positions and rechecks a move at commit', () => {
  expect.assertions(5)

  const table = createGridTable({
    ...options,
    data: [...data, { id: 'd', name: 'Dee', team: 'Ops', points: 5 }],
  })

  let allowMoves = true

  const policy = {
    isDisabled: (row: { id: string }) => row.id === 'b',
    canMove: (_row: unknown, _from: number, to: number) =>
      allowMoves && to !== 1,
  }

  const moved: string[] = []
  const steps = getGridRowSteps(
    table,
    'a',
    (_next, move) => {
      moved.push(move.nextId ?? '')
    },
    policy,
  )

  expect(getGridRowSteps(table, 'b', () => {}, policy).later).toBeUndefined()
  expect(steps.later).toBeDefined()
  steps.later?.()
  expect(moved).toEqual(['d'])
  allowMoves = false
  steps.later?.()
  expect(moved).toEqual(['d'])
  requestGridRowMove(
    table,
    'a',
    { id: 'd' },
    'pointer',
    () => moved.push('invalid'),
    policy,
  )

  expect(moved).toEqual(['d'])
})

test('refresh controls block overlapping requests and allow retry after a failure', () => {
  let calls = 0
  const options = {
    refresh: () => {
      calls++
    },
  }

  const busy = getGridRefresh(options, { status: 'loading' })

  expect(busy.refreshing).toBe(true)
  expect(busy.disabled).toBe(true)
  busy.refresh()
  getGridRefresh(
    { ...options, refreshing: false },
    { status: 'loading' },
  ).refresh()

  getGridRefresh({ ...options, refreshing: true }).refresh()
  expect(calls).toBe(0)

  const idle = getGridRefresh(options, { status: 'idle' })

  expect(idle.refreshing).toBe(false)
  expect(idle.disabled).toBe(true)
  idle.refresh()
  expect(calls).toBe(0)

  const failed = getGridRefresh(options, { status: 'error', message: 'Failed' })

  expect(failed.refreshing).toBe(false)
  expect(failed.disabled).toBe(false)
  failed.refresh()
  expect(calls).toBe(1)
})

test('load more is available only when a batch remains and the request is ready', () => {
  let calls = 0

  const options = {
    hasMore: true,
    load() {
      calls++
    },
  }

  for (const request of [
    { status: 'idle' } as const,
    { status: 'loading' } as const,
    { status: 'error', message: 'Unavailable' } as const,
  ]) {
    const controls = getGridLoadMore(options, request)

    expect(controls.disabled).toBe(true)
    controls.load()
  }

  getGridLoadMore({ ...options, hasMore: false }).load()
  expect(calls).toBe(0)

  const ready = getGridLoadMore(options, { status: 'ready' })

  expect(ready.disabled).toBe(false)
  ready.load()
  expect(calls).toBe(1)
})

test('facet filters match any selected value and keep zero-count choices available', () => {
  const table = createGridTable({
    ...options,
    columns: [
      { accessorKey: 'name' },
      { accessorKey: 'team', filterFn: gridFacetFilter },
    ],
  })

  function facets() {
    const filter = getGridColumnFilter(table, 'team')

    if (!filter) {
      throw new Error('Expected an eligible team facet filter')
    }

    return getGridColumnFacets(filter)
  }

  expect(facets().options).toEqual([
    { value: 'Design', count: 2, selected: false },
    { value: 'Ops', count: 1, selected: false },
  ])

  facets().setSelected('Ops', true)
  expect(table.getRowModel().rows.map(({ id }) => id)).toEqual(['c'])
  facets().setSelected('Design', true)
  expect(table.getRowModel().rows.map(({ id }) => id)).toEqual(['a', 'b', 'c'])
  table.setGlobalFilter('Ada')
  expect(facets().options).toEqual([
    { value: 'Design', count: 1, selected: true },
    { value: 'Ops', count: 0, selected: true },
  ])

  expect(facets().search(' OPS ')).toEqual([
    { value: 'Ops', count: 0, selected: true },
  ])

  expect(
    facets().search('creative', ({ value }) =>
      value === 'Design' ? 'Creative' : String(value),
    ),
  ).toEqual([{ value: 'Design', count: 1, selected: true }])

  expect(facets().search('missing')).toEqual([])

  facets().setSelected('Design', false)
  expect(table.getRowModel().rows).toEqual([])
  facets().setSelected('Ops', false)
  expect(getGridColumnFilter(table, 'team')?.value).toBeUndefined()
  expect(table.getRowModel().rows.map(({ id }) => id)).toEqual(['a'])
})

test('controlled facet updates compose before the owner renders', () => {
  let columnFilters: { id: string; value: unknown }[] = []
  const table = createGridTable({
    ...options,
    columns: [{ accessorKey: 'team', filterFn: gridFacetFilter }],
    state: { columnFilters },
    onColumnFiltersChange(update) {
      columnFilters =
        typeof update === 'function' ? update(columnFilters) : update
    },
  })

  const filter = getGridColumnFilter(table, 'team')

  if (!filter) {
    throw new Error('Expected an eligible team facet filter')
  }

  const facets = getGridColumnFacets(
    filter,
    new Map([
      ['Design', 4],
      ['Ops', 2],
      ['Other', 1],
    ]),
  )

  facets.setSelected('Design', true)
  getGridFacetSearch(facets, '  ').clearMatching()
  getGridFacetSearch(facets, 'no matches').selectMatching()
  expect(columnFilters).toEqual([{ id: 'team', value: ['Design'] }])
  getGridFacetSearch(facets, 'group', ({ value }) =>
    value === 'Design' ? 'Design' : `Group ${value}`,
  ).selectMatching()

  expect(columnFilters).toEqual([
    { id: 'team', value: ['Design', 'Ops', 'Other'] },
  ])

  facets.setSelectedMany(['Design', 'Other'], false)
  expect(columnFilters).toEqual([{ id: 'team', value: ['Ops'] }])
  facets.setSelected('Ops', false)
  expect(columnFilters).toEqual([])
})

test('saved queries and layouts preserve preferences for renamed columns', () => {
  const previous = createGridTable({
    ...options,
    initialState: {
      sorting: [{ id: 'name', desc: true }],
      columnFilters: [{ id: 'name', value: 'Ada' }],
      grouping: ['name'],
      pagination: { pageIndex: 2, pageSize: 10 },
      columnOrder: ['points', 'name', 'team'],
      columnSizing: { name: 180 },
      columnVisibility: { name: false },
      columnPinning: { start: ['name'], end: [] },
    },
  })

  const current = createGridTable({
    ...options,
    columns: [
      { accessorKey: 'name', id: 'fullName' },
      ...options.columns.slice(1),
    ],
  })

  const columnAliases = new Map([['name', 'fullName']])

  expect(
    resolveGridQuery(current, captureGridQuery(previous), {
      columnAliases,
      columnFilter: (id) => id === 'fullName',
    }),
  ).toEqual({
    sorting: [{ id: 'fullName', desc: true }],
    columnFilters: [{ id: 'fullName', value: 'Ada' }],
    grouping: ['fullName'],
    globalFilter: undefined,
    pagination: { pageIndex: 2, pageSize: 10 },
  })

  expect(
    resolveGridColumnLayout(
      current,
      captureGridColumnLayout(previous),
      columnAliases,
    ),
  ).toEqual({
    columnOrder: ['points', 'fullName', 'team'],
    columnSizing: { fullName: 180 },
    columnVisibility: { fullName: false },
    columnPinning: { start: ['fullName'], end: [] },
  })
})

test('saved views restore query and layout together against current column IDs', () => {
  const previous = createGridTable({
    ...options,
    initialState: {
      sorting: [{ id: 'name', desc: true }],
      columnSizing: { name: 190 },
      columnVisibility: { team: false },
    },
  })

  const current = createGridTable({
    ...options,
    columns: [
      { accessorKey: 'name', id: 'fullName' },
      ...options.columns.slice(1),
    ],
  })

  const saved = JSON.parse(JSON.stringify(captureGridView(previous)))
  const columnAliases = new Map([['name', 'fullName']])
  const restored = resolveGridView(current, saved, { columnAliases })

  expect(restored?.sorting).toEqual([{ id: 'fullName', desc: true }])
  expect(restored?.columnSizing).toEqual({ fullName: 190 })
  expect(restored?.columnVisibility).toEqual({ team: false })
  expect(current.store.get().sorting).toEqual([])
  expect(current.store.get().columnSizing).toEqual({})
  expect(
    resolveGridView(current, { ...saved, layout: { version: 2 } }),
  ).toBeUndefined()

  expect(
    resolveGridView(current, { ...saved, query: { version: 2 } }),
  ).toBeUndefined()
})
