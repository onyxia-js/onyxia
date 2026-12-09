import { One, useSearchParams } from 'one'
import { DataGrid, exportGridCsv, getGridColumnSort, gridFacetFilter, streamGridCsv, type DataGridHandle, type DataGridOptions, type DataGridRequest } from 'onyxia/data-grid'
import { saveStreamAs } from 'onyxia/files'
import { useRef, useState } from 'react'
import { people as data, type Person } from '../components/grid-people'

const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 260, filterFn: 'includesString' },
  { accessorKey: 'team', header: 'Team', size: 260, filterFn: gridFacetFilter },
  { accessorKey: 'points', header: 'Points', size: 230, aggregationFn: 'sum', filterFn: 'inNumberRange' },
]
const nestedColumns: DataGridOptions<Person>['columns'] = [
  { id: 'identity', header: 'Identity', columns: columns.slice(0, 2) },
  ...columns.slice(2),
]
const getRowId = (person: Person) => person.id

export default function GridExample() {
  const [sorting, setSorting] = useState<{ id: string; desc: boolean }[]>([])
  const [rowSelection, setRowSelection] = useState<Record<string, true>>({})
  const [rtl, setRtl] = useState(false)
  const [inspectedPerson, setInspectedPerson] = useState<string>()
  const [inspectedSelection, setInspectedSelection] = useState(0)
  const [copyStatus, setCopyStatus] = useState('')
  const [saveStatus, setSaveStatus] = useState('')
  const [saving, setSaving] = useState(false)
  const [copying, setCopying] = useState(false)
  const [nested, setNested] = useState(false)
  const [settings, setSettings] = useState(false)
  const [firstVisible, setFirstVisible] = useState(0)
  const [paged, setPaged] = useState(false)
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER })
  const searchParams = useSearchParams()
  const showAccessibilityLinks = searchParams.has('accessible')
  const customHeader = searchParams.has('custom-header')
  const gridRef = useRef<DataGridHandle>(null)
  const [request, setRequest] = useState<DataGridRequest>({ status: 'ready' })
  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1 id="people-grid-title">People</h1>
      {showAccessibilityLinks && <p id="people-grid-instructions">Press Enter to enter the grid, then use arrow keys to move between cells.</p>}
      <button type="button" aria-expanded={settings} onClick={() => setSettings(!settings)}>Column settings</button>
      <button type="button" aria-pressed={paged} onClick={() => {
        setPagination({ pageIndex: 0, pageSize: paged ? Number.MAX_SAFE_INTEGER : 25 })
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
        direction={rtl ? "rtl" : "ltr"} keyboardNavigation sortControls gridRef={gridRef} pinRows request={request} pagination={paged} pageNavigation label="People" selection search columnFilters resizeColumns reorderColumns
        expansionControls={settings}
        renderColumnSettings={settings ? (_table, defaults) => (
          <section aria-label="People column settings" data-testid="people-column-settings">
            {defaults}
          </section>
        ) : undefined}
        options={{ data, columns: nested ? nestedColumns : columns, getRowId, keepPinnedRows: true, state: { sorting, rowSelection, pagination }, onPaginationChange: setPagination, onSortingChange: setSorting,
          onRowSelectionChange: setRowSelection,
          isMultiSortEvent: (event) => Boolean(
            event && typeof event === 'object' &&
            (('altKey' in event && event.altKey) || ('shiftKey' in event && event.shiftKey))
          ),
        }}
        renderHeader={customHeader ? (header, table, defaults) => {
          if (header.isPlaceholder || header.column.id !== 'team') return defaults
          const sort = getGridColumnSort(table, header.column.id)
          return sort ? (
            <button type="button" onClick={sort.toggleFromEvent}>
              Sort by Team{sort.labelSuffix()}
            </button>
          ) : defaults
        } : undefined}
        renderColumnFilter={({ column, value, setValue }, defaults) => column.id === 'points' ? (
          <input
            aria-label="Minimum points"
            inputMode="numeric"
            value={Array.isArray(value) ? String(value[0] ?? '') : ''}
            onChange={(event) => {
              const min = event.currentTarget.value
              setValue(min ? [min, null] : undefined)
            }}
          />
        ) : defaults}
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
                const csv = exportGridCsv(table, { rows: 'selected', columnIds: ['name', 'team'] })
                const copied = csv && await One.Clipboard.setString(csv)
                setCopyStatus(copied ? 'Copied selected rows' : 'Could not copy selected rows')
              } catch {
                setCopyStatus('Could not copy selected rows')
              } finally {
                setCopying(false)
              }
            }}>Copy selected rows as CSV</button>
            <button type="button" disabled={saving || loadedRows.length === 0} onClick={async () => {
              setSaving(true)
              setSaveStatus('')
              try {
                const result = await saveStreamAs('people.csv',
                  streamGridCsv(table, { rows: 'selected', columnIds: ['name', 'team'] }),
                  { mimeType: 'text/csv', maxBytes: 1024 * 1024 },
                )
                setSaveStatus(result === 'saved' ? 'Saved selected rows' :
                  result === 'cancelled' ? 'Save cancelled' : 'Saving files is unavailable')
              } catch {
                setSaveStatus('Could not save selected rows')
              } finally {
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
        renderFooter={(table, defaults) => (
          <>
            {defaults}
            {paged && <span data-testid="grid-page-first-visible">First visible row on page: {firstVisible + 1}</span>}
            {paged && <button type="button" onClick={() => {
              const lastRow = table.getRowModel().rows.at(-1)
              if (lastRow) gridRef.current?.scrollToRow(lastRow.id, { animated: false })
            }}>Jump to last row on page</button>}
          </>
        )}
        getRowLabel={(row) => row.getIsGrouped() ? String(row.groupingValue) : row.original.name}
      />
      {saveStatus && <p role="status">{saveStatus}</p>}
      {copyStatus && <p role="status">{copyStatus}</p>}
      {inspectedSelection > 0 && <p role="status">Inspected {inspectedSelection} selected records</p>}
      {inspectedPerson && <p role="status">Inspected {inspectedPerson}</p>}
    </main>
  )
}
