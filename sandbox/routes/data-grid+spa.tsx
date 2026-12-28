import { One, useSearchParams } from 'one'
import { Checkbox } from 'one/ui'
import { captureGridQuery, captureGridRowPinning, DataGrid, gridBooleanFilter, exportGridCsv, getGridColumnFacets, getGridColumnSort, getGridFacetSearch, getGridPagination, getGridRowPage, gridDateRangeFilter, gridFacetFilter, parseGridDateRange, resolveGridQuery, resolveGridRowPinning, streamGridCsv, useGridDisclosure, useGridRangeDraft, useDataGrid, type DataGridColumnFilter, type DataGridHandle, type DataGridOptions, type DataGridRequest, type GridCellAddress, type GridCsvProgress, type GridFacetOption, type GridQuery, type GridQueryValidation, type GridController } from 'onyxia/data-grid'
import { useSnapshot } from 'onyxia/valtio'
import { saveStreamAs } from 'onyxia/files'
import { memo, useLayoutEffect, useRef, useState } from 'react'
import { people as data, type Person } from '../components/grid-people'

const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 260, filterFn: 'includesString' },
  { accessorKey: 'team', header: 'Team', size: 260, filterFn: gridFacetFilter },
  { accessorKey: 'points', header: 'Points', size: 230, aggregationFn: 'sum', filterFn: 'inNumberRange' },
]
const facetExampleRows = data.slice(0, 40)
const facetExampleColumns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 260, filterFn: gridFacetFilter },
  { accessorKey: 'team', header: 'Team', size: 160 },
]
const booleanExampleRows = data.slice(0, 4)
const booleanColumns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 260 },
  {
    id: 'reviewed',
    header: 'Reviewed',
    accessorFn: (person) => person.points % 2 === 0,
    cell: ({ getValue }) => getValue() ? 'Yes' : 'No',
    filterFn: gridBooleanFilter,
    size: 160,
  },
]
const dateExampleRows = data.slice(0, 29)
const dateColumns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 260 },
  {
    id: 'date',
    header: 'Date',
    accessorFn: (person) => `2024-02-${String(person.points).padStart(2, '0')}`,
    filterFn: gridDateRangeFilter,
    size: 230,
  },
]
const nestedColumns: DataGridOptions<Person>['columns'] = [
  { id: 'identity', header: 'Identity', columns: columns.slice(0, 2) },
  ...columns.slice(2),
]
const sortableGroupColumns: DataGridOptions<Person>['columns'] = [
  {
    id: 'identity',
    header: 'Identity',
    accessorFn: (person) => person.name,
    columns: columns.slice(0, 2),
  },
  ...columns.slice(2),
]
const getRowId = (person: Person) => person.id

const queryKey = 'sandbox.people-query'
const rowPinsKey = 'sandbox.people-row-pins'
const columnAliases = new Map([['department', 'team']])
const queryValidation: GridQueryValidation = {
  columnAliases,
  migrateColumnFilter: (id, value) => id === 'team' && value === 'Creative' ? ['Design'] : value,
  globalFilter: (value) => value === undefined || typeof value === 'string',
  columnFilter(id, value) {
    switch (id) {
      case 'name':
        return typeof value === 'string'
      case 'team':
        return Array.isArray(value) && value.every((team) => typeof team === 'string')
      case 'date':
        return Array.isArray(value) && value.length === 2 &&
          value.every((bound) => bound === null || typeof bound === 'string') &&
          parseGridDateRange(value[0] ?? '', value[1] ?? '') !== undefined
      case 'reviewed':
        return typeof value === 'boolean'
      case 'points':
        return Array.isArray(value) && value.length === 2 && value.every((bound) =>
          bound === null || (
            (typeof bound === 'string' || typeof bound === 'number') &&
            Number.isFinite(Number(bound))
          ),
        )
      default:
        return false
    }
  },
}

function PointsRangeEditor({ value, setValue }: {
  value: unknown
  setValue: (value: unknown) => void
}) {
  const draft = useGridRangeDraft(value, setValue, 'number')

  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <input aria-label="Minimum points" value={draft.min} onChange={(event) => draft.setMin(event.currentTarget.value)} />
      <input aria-label="Maximum points" value={draft.max} onChange={(event) => draft.setMax(event.currentTarget.value)} />
      {draft.invalid && <span role="status">Enter a valid points range</span>}
      <button type="button" disabled={draft.invalid || !draft.changed} onClick={draft.apply}>Apply points filter</button>
      <button type="button" disabled={!draft.changed} onClick={draft.discard}>Discard points draft</button>
    </div>
  )
}

function PeopleFacet({ filter }: { filter: DataGridColumnFilter<Person> }) {
  const { open, trigger, panel } = useGridDisclosure()
  const [query, setQuery] = useState('')
  const facets = getGridColumnFacets(filter)
  const label = (choice: GridFacetOption) => `${choice.value} (${choice.count})`
  const search = getGridFacetSearch(facets, query, label)

  return (
    <>
      <button type="button" {...trigger}>Filter name</button>
      {open && (
        <fieldset {...panel} aria-label="Name choices">
          <input aria-label="Search name choices" value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
          {search.active && (
            <div>
              <button type="button" disabled={!search.canSelectMatching} onClick={search.selectMatching}>Select matching choices</button>
              <button type="button" disabled={!search.canClearMatching} onClick={search.clearMatching}>Clear matching choices</button>
            </div>
          )}
          <div style={{ maxHeight: 120, overflowY: 'auto' }}>
            {search.choices.map((choice) => (
              <div key={String(choice.value)} style={{ display: 'flex', gap: 4 }}>
                <Checkbox.Root aria-label={label(choice)} checked={choice.selected} onCheckedChange={(checked) => facets.setSelected(choice.value, checked)} />
                <span>{label(choice)}</span>
              </div>
            ))}
            {!search.choices.length && <span role="status">No matching name choices</span>}
          </div>
        </fieldset>
      )}
    </>
  )
}

const PeopleSortPanel = memo(function PeopleSortPanel({ grid }: { grid: GridController<Person> }) {
  const { table } = grid
  const { sorting } = useSnapshot(grid.state$)
  const descending = sorting.some(({ id, desc }) => id === 'name' && desc)
  const { open, trigger, panel, dismiss } = useGridDisclosure()

  return (
    <>
      <button type="button" {...trigger}>Sort columns</button>
      {open && (
        <fieldset {...panel} aria-label="Sort columns" style={{ display: 'flex', gap: 8 }}>
          <button type="button" aria-pressed={descending} onClick={() => getGridColumnSort(table, 'name')?.setDirection('desc')}>Sort Name descending</button>
          <button type="button" onClick={dismiss}>Close sort panel</button>
        </fieldset>
      )}
    </>
  )
})

export default function GridExample() {
  const [query, setQuery] = useState<GridQuery>({
    sorting: [],
    grouping: [],
    columnFilters: [],
    globalFilter: undefined,
    pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
  })
  const [rowSelection, setRowSelection] = useState<Record<string, true>>({})
  const [rowPinning, setRowPinning] = useState({ top: [] as string[], bottom: [] as string[] })
  const [rtl, setRtl] = useState(false)
  const [inspectedPerson, setInspectedPerson] = useState<string>()
  const [inspectedSelection, setInspectedSelection] = useState(0)
  const [copyStatus, setCopyStatus] = useState('')
  const [saveStatus, setSaveStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveProgress, setSaveProgress] = useState<GridCsvProgress>()
  const localSave = useRef<AbortController | null>(null)
  useLayoutEffect(() => () => localSave.current?.abort(), [])
  const [copying, setCopying] = useState(false)
  const [nested, setNested] = useState(false)
  const [settings, setSettings] = useState(false)
  const [firstVisible, setFirstVisible] = useState(0)
  const [paged, setPaged] = useState(false)
  const searchParams = useSearchParams()
  const showAccessibilityLinks = searchParams.has('accessible')
  const customSortPanel = searchParams.has('custom-sort-panel')
  const customHeader = searchParams.has('custom-header')
  const customRangeFilter = searchParams.has('custom-range-filter')
  const defaultRangeFilter = searchParams.has('range-filter')
  const dateFilter = searchParams.has('date-filter')
  const booleanFilter = searchParams.has('boolean-filter')
  const savePins = searchParams.has('save-pins')
  const [pinStatus, setPinStatus] = useState('')
  const locateRow = searchParams.has('locate-row')
  const csvReport = searchParams.has('csv-report')
  const copyFiltered = searchParams.has('csv-filtered-records')
  const customFacet = searchParams.has('custom-facet')
  const searchFacet = customFacet || searchParams.has('search-facet')
  const sortGroup = searchParams.has('sortable-group')
  const searchShortcut = searchParams.has('search-shortcut')
  const customSearchShortcut = searchParams.has('custom-search-shortcut')
  const searchInput = useRef<HTMLInputElement>(null)
  const composingSearch = useRef(false)
  const returnFromSearch = useRef<(() => boolean) | undefined>(undefined)
  const showSavedQuery = searchParams.has('saved-query')
  const [disableFilters, setDisableFilters] = useState(() => searchParams.has('disable-filters'))
  const debouncedSearch = searchParams.has('debounced-search') || customSearchShortcut
  const [searchResetKey, setSearchResetKey] = useState(0)
  const [searchPending, setSearchPending] = useState(false)
  const [columnFilterPending, setColumnFilterPending] = useState(false)
  const [queryStorage, setQueryStorage] = useState(() => {
    try {
      return { available: showSavedQuery && One.Storage.getItem(queryKey) !== null, message: '' }
    } catch {
      return { available: false, message: 'Could not read saved query' }
    }
  })
  const gridRef = useRef<DataGridHandle>(null)
  const cellToRestore = useRef<GridCellAddress | undefined>(undefined)

  useLayoutEffect(() => {
    const cell = cellToRestore.current
    cellToRestore.current = undefined
    if (cell) gridRef.current?.focusCell(cell)
  }, [query])
  const [request, setRequest] = useState<DataGridRequest>({ status: 'ready' })
  function updateQuery<K extends keyof GridQuery>(
    key: K,
    update: GridQuery[K] | ((current: GridQuery[K]) => GridQuery[K]),
  ) {
    setQuery((current) => ({
      ...current,
      [key]: typeof update === 'function'
        ? (update as (value: GridQuery[K]) => GridQuery[K])(current[key])
        : update,
    }))
  }

  const grid = useDataGrid<Person>({
    defaultColumn: { filterFn: 'includesString' },
    data: searchFacet ? facetExampleRows : booleanFilter ? booleanExampleRows : dateFilter ? dateExampleRows : data,
    columns: searchFacet ? facetExampleColumns : booleanFilter ? booleanColumns : dateFilter ? dateColumns : nested ? (sortGroup ? sortableGroupColumns : nestedColumns) : columns,
    initialState: csvReport ? { columnVisibility: { team: false } } : undefined,
    getRowId, keepPinnedRows: true, state: { ...query, rowSelection, rowPinning },
    onRowPinningChange: setRowPinning,
    enableFilters: !disableFilters,
    autoResetPageIndex: showSavedQuery ? false : undefined,
    onPaginationChange: (update) => updateQuery('pagination', update),
    onSortingChange: (update) => {
      updateQuery('sorting', update)
      if (showSavedQuery) updateQuery('pagination', (page) => ({ ...page, pageIndex: 0 }))
    },
    onGroupingChange: (update) => {
      updateQuery('grouping', (current) => typeof update === 'function' ? update(current ?? []) : update)
      if (showSavedQuery) updateQuery('pagination', (page) => ({ ...page, pageIndex: 0 }))
    },
    onGlobalFilterChange: (update) => updateQuery('globalFilter', update),
    onColumnFiltersChange: (update) => updateQuery('columnFilters', update),
    onRowSelectionChange: setRowSelection,
    isMultiSortEvent: (event) => Boolean(
      event && typeof event === 'object' &&
      (('altKey' in event && event.altKey) || ('shiftKey' in event && event.shiftKey))
    ),
  })

  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1 id="people-grid-title">People</h1>
      {showAccessibilityLinks && <p id="people-grid-instructions">Press Enter to enter the grid, then use arrow keys to move between cells.</p>}
      <button type="button" aria-expanded={settings} onClick={() => setSettings(!settings)}>Column settings</button>
      <button type="button" aria-pressed={paged} onClick={() => {
        updateQuery('pagination', { pageIndex: 0, pageSize: paged ? Number.MAX_SAFE_INTEGER : 25 })
        setPaged(!paged)
      }}>Paginate rows</button>
      <button type="button" disabled={request.status === 'error'} onClick={() => {
        setRequest(request.status === 'ready'
          ? { status: 'loading' }
          : { status: 'error', message: 'Could not refresh people', retry: () => setRequest({ status: 'ready' }) })
      }}>{request.status === 'ready' ? 'Preview loading' : 'Preview request failure'}</button>
      <button type="button" onClick={() => gridRef.current?.scrollToRow("1200", { animated: false })}>Jump to Person 1200</button>
      <button type="button" onClick={() => gridRef.current?.scrollToColumn("points", { animated: false })}>Jump to Points column</button>
      <button type="button" aria-pressed={rtl} onClick={() => setRtl(!rtl)}>Right-to-left layout</button>
      <button type="button" aria-pressed={nested} onClick={() => setNested(!nested)}>Group column headers</button>
      <DataGrid id="people-grid"
        aria-labelledby={showAccessibilityLinks ? 'people-grid-title' : undefined}
        aria-describedby={showAccessibilityLinks ? 'people-grid-instructions' : undefined}
        direction={rtl ? "rtl" : "ltr"} keyboardNavigation sortControls gridRef={gridRef} pinRows request={request} pagination={paged} pageNavigation label="People" selection search searchShortcut={customSearchShortcut ? (returnToGrid) => {
          const input = searchInput.current
          input?.focus()
          if (input && input.ownerDocument.activeElement === input) {
            returnFromSearch.current = returnToGrid
            return true
          }
          return false
        } : searchShortcut} columnFilters resizeColumns reorderColumns
        activeColumnFilters={searchParams.has('active-filters')}
        expansionControls={settings}
        renderSortControls={customSortPanel ? () => <PeopleSortPanel grid={grid} /> : undefined}
        renderColumnSettings={settings ? (_table, defaults) => (
          <section aria-label="People column settings" data-testid="people-column-settings">
            {defaults}
          </section>
        ) : undefined}
        grid={grid}
        searchDebounceMs={debouncedSearch ? 200 : undefined}
        searchResetKey={searchResetKey}
        columnFilterResetKey={searchResetKey}
        onColumnFilterPendingChange={showSavedQuery ? setColumnFilterPending : undefined}
        onSearchPendingChange={showSavedQuery ? setSearchPending : undefined}
        renderSearch={customSearchShortcut ? (filters, _defaults, draft) => (
          <input ref={searchInput} aria-label="Find people" value={draft.text} disabled={!filters.canSearch}
            onBlur={() => { returnFromSearch.current = undefined }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || composingSearch.current) return
              if (event.key === 'Enter' && draft.pending) {
                event.preventDefault()
                draft.flush()
              }
              if (event.key === 'Escape' && returnFromSearch.current?.()) {
                event.preventDefault()
              }
            }}
            onChange={(event) => draft.setText(event.currentTarget.value, composingSearch.current)}
            onCompositionStart={() => { composingSearch.current = true }}
            onCompositionEnd={(event) => {
              composingSearch.current = false
              draft.setText(event.currentTarget.value)
            }}
          />
        ) : undefined}
        renderToolbar={showSavedQuery ? (table, defaults) => (
          <>
            {defaults}
            <button type="button" aria-pressed={disableFilters} onClick={() => setDisableFilters((disabled) => !disabled)}>
              Disable filtering
            </button>
            <button type="button" disabled={searchPending || columnFilterPending} onClick={() => {
              try {
                One.Storage.setItem(queryKey, JSON.stringify({
                  ...captureGridQuery(table),
                  cell: gridRef.current?.getLastFocusedCell(),
                }))
                setQueryStorage({ available: true, message: 'Saved query' })
              } catch {
                setQueryStorage((state) => ({ ...state, message: 'Could not save query' }))
              }
            }}>Save query</button>
            <button type="button" disabled={!queryStorage.available} onClick={() => {
              try {
                const saved = One.Storage.getItem(queryKey)
                const snapshot = saved === null ? undefined : JSON.parse(saved)
                const restored = resolveGridQuery(table, snapshot, queryValidation)
                if (restored) {
                  const cell = snapshot?.cell
                  cellToRestore.current = typeof cell?.rowId === 'string' && typeof cell?.columnId === 'string'
                    ? { rowId: cell.rowId, columnId: columnAliases.get(cell.columnId) ?? cell.columnId }
                    : undefined
                  setSearchResetKey((key) => key + 1)
                  setQuery((current) => ({ ...current, ...restored }))
                  setPaged(restored.pagination.pageSize !== Number.MAX_SAFE_INTEGER)
                }
                setQueryStorage({
                  available: saved !== null,
                  message: restored ? 'Restored saved query' : 'Could not restore saved query',
                })
              } catch {
                setQueryStorage((state) => ({ ...state, message: 'Could not restore saved query' }))
              }
            }}>Restore query</button>
            <button type="button" disabled={!queryStorage.available} onClick={() => {
              try {
                One.Storage.removeItem(queryKey)
                setQueryStorage({ available: false, message: 'Forgot saved query' })
              } catch {
                setQueryStorage((state) => ({ ...state, message: 'Could not forget saved query' }))
              }
            }}>Forget saved query</button>
            <span role="status" data-testid="saved-query-status">{queryStorage.message}</span>
          </>
        ) : undefined}
        renderHeader={customHeader ? (header, table, defaults) => {
          if (header.isPlaceholder || header.column.id !== 'team') return defaults
          const sort = getGridColumnSort(table, header.column.id)
          return sort ? (
            <button type="button" onClick={sort.toggleFromEvent}>
              Sort by Team{sort.labelSuffix()}
            </button>
          ) : defaults
        } : undefined}
        renderColumnFilter={(filter, defaults) => {
          const { column, value, setValue } = filter
          if (column.id === 'name' && customFacet) return <PeopleFacet filter={filter} />
          return column.id === 'points' && customRangeFilter ? (
            <PointsRangeEditor value={value} setValue={setValue} />
          ) : column.id === 'points' && !defaultRangeFilter ? (
            <input
              aria-label="Minimum points"
              inputMode="numeric"
              value={Array.isArray(value) ? String(value[0] ?? '') : ''}
              onChange={(event) => {
                const min = event.currentTarget.value
                setValue(min ? [min, null] : undefined)
              }}
            />
          ) : defaults
        }}
        renderRowActions={(row, _table, defaults) => (
          <>
            {defaults}
            {!row.getIsGrouped() && (
              <button type="button" aria-label={`Inspect ${row.original.name}`} onClick={() => setInspectedPerson(row.original.name)}>
                Inspect
              </button>
            )}
          </>
        )}
        renderSelectionActions={({ ids, loadedRows }, table) => (
          <>
            <button type="button" disabled={ids.length === 0} onClick={() => setInspectedSelection(ids.length)}>
              Inspect selection
            </button>
            <button type="button" disabled={copying || loadedRows.length === 0} onClick={async () => {
              setCopying(true)
              setCopyStatus('')
              try {
                const csv = exportGridCsv(table, csvReport
                  ? { rows: ids, orderedColumnIds: ['team', 'name'] }
                  : { rows: ids, columnIds: ['name', 'team'] })
                const copied = csv && await One.Clipboard.setString(csv)
                setCopyStatus(copied ? 'Copied selected rows' : 'Could not copy selected rows')
              } catch {
                setCopyStatus('Could not copy selected rows')
              } finally {
                setCopying(false)
              }
            }}>Copy selected rows as CSV</button>
            <button type="button" disabled={saving || loadedRows.length === 0} onClick={async () => {
              if (localSave.current) return
              const controller = new AbortController()
              const { signal } = controller
              localSave.current = controller
              setSaving(true)
              setSaveProgress(undefined)
              setSaveStatus('')
              try {
                const result = await saveStreamAs('people.csv',
                  streamGridCsv(table, { rows: 'selected', columnIds: ['name', 'team'], signal, onProgress: setSaveProgress }),
                  { mimeType: 'text/csv', maxBytes: 1024 * 1024, signal },
                )
                setSaveStatus(result === 'saved' ? 'Saved selected rows' :
                  result === 'cancelled' ? 'Save cancelled' : 'Saving files is unavailable')
              } catch {
                setSaveStatus(signal.aborted ? 'Save cancelled' : 'Could not save selected rows')
              } finally {
                localSave.current = null
                setSaving(false)
              }
            }}>Save selected rows as CSV</button>
          </>
        )}
        onCopyCell={(cell) => {
          if (cell.column.id === 'points') return false
          void One.Clipboard.setString(String(cell.getValue() ?? '')).then(
            (copied) => setCopyStatus(copied ? 'Copied cell' : 'Could not copy cell'),
            () => setCopyStatus('Could not copy cell'),
          )
          return true
        }}
        onBodyRangeChange={paged ? ({ first }) => setFirstVisible(first) : undefined}
        renderFooter={(table, defaults) => {
          const page = locateRow && paged ? getGridRowPage(table, '42') : undefined
          return (
            <>
              {defaults}
              {savePins && (
                <>
                  <button type="button" onClick={() => {
                    try {
                      One.Storage.setItem(rowPinsKey, JSON.stringify(captureGridRowPinning(table)))
                      setPinStatus('Saved row pins')
                    } catch {
                      setPinStatus('Could not save row pins')
                    }
                  }}>Save row pins</button>
                  <button type="button" onClick={() => {
                    try {
                      const saved = One.Storage.getItem(rowPinsKey)
                      const restored = saved === null ? undefined : resolveGridRowPinning(table, JSON.parse(saved))
                      if (restored) table.setRowPinning(restored)
                      setPinStatus(restored ? 'Restored row pins' : 'Could not restore row pins')
                    } catch {
                      setPinStatus('Could not restore row pins')
                    }
                  }}>Restore row pins</button>
                </>
              )}
              {copyFiltered && <button type="button" onClick={async () => {
                try {
                  const csv = exportGridCsv(table, { rows: 'filtered-records', orderedColumnIds: ['name', 'team'] })
                  const copied = csv && await One.Clipboard.setString(csv)
                  setCopyStatus(copied ? 'Copied matching records' : 'Could not copy matching records')
                } catch {
                  setCopyStatus('Could not copy matching records')
                }
              }}>Copy matching records as CSV</button>}
              {locateRow && paged && (
                <button type="button" disabled={page === undefined} onClick={() => {
                  if (page === undefined) return
                  const cell = { rowId: '42', columnId: 'name' }
                  const paging = getGridPagination(table)
                  if (page === paging.page) {
                    gridRef.current?.focusCell(cell)
                  } else if (paging.canGoToPage(page)) {
                    cellToRestore.current = cell
                    paging.goToPage(page)
                  }
                }}>Go to Person 0042</button>
              )}
              {paged && <span data-testid="grid-page-first-visible">First visible row on page: {firstVisible + 1}</span>}
              {paged && <button type="button" onClick={() => {
                const lastRow = table.getRowModel().rows.at(-1)
                if (lastRow) gridRef.current?.scrollToRow(lastRow.id, { animated: false })
              }}>Jump to last row on page</button>}
            </>
          )
        }}
        getRowLabel={(row) => row.getIsGrouped() ? String(row.groupingValue) : row.original.name}
      />
      {saving && saveProgress && saveProgress.totalRows > 0 && (
        <div role="progressbar"
          aria-label="CSV rows generated"
          aria-valuemin={0}
          aria-valuemax={saveProgress.totalRows}
          aria-valuenow={saveProgress.generatedRows}
        >
          {saveProgress.generatedRows} of {saveProgress.totalRows} rows generated
        </div>
      )}
      {saving && <button type="button" onClick={() => localSave.current?.abort()}>Cancel selected CSV export</button>}
      {pinStatus && <p role="status">{pinStatus}</p>}
      {saveStatus && <p role="status">{saveStatus}</p>}
      {copyStatus && <p role="status">{copyStatus}</p>}
      {inspectedSelection > 0 && <p role="status">Inspected {inspectedSelection} selected records</p>}
      {inspectedPerson && <p role="status">Inspected {inspectedPerson}</p>}
    </main>
  )
}
