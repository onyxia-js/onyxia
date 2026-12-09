import { DataGrid, type DataGridHandle, type DataGridOptions, type DataGridRequest } from 'onyxia/data-grid'
import { useRef, useState } from 'react'

type Person = { id: string; name: string; team: string; points: number }
const data: Person[] = Array.from({ length: 1200 }, (_, i) => ({
  id: String(i + 1),
  name: `Person ${String(i + 1).padStart(4, '0')}`,
  team: ['Design', 'Engineering', 'Operations'][i % 3]!,
  points: i + 1,
}))
const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 260, filterFn: 'includesString' },
  { accessorKey: 'team', header: 'Team', size: 260, filterFn: 'includesString' },
  { accessorKey: 'points', header: 'Points', size: 230, aggregationFn: 'sum', filterFn: 'inNumberRange' },
]
const getRowId = (person: Person) => person.id

export default function GridExample() {
  const [sorting, setSorting] = useState<{ id: string; desc: boolean }[]>([])
  const [rowSelection, setRowSelection] = useState<Record<string, true>>({})
  const [rtl, setRtl] = useState(false)
  const [inspectedPerson, setInspectedPerson] = useState<string>()
  const [inspectedSelection, setInspectedSelection] = useState(0)
  const [settings, setSettings] = useState(false)
  const [paged, setPaged] = useState(false)
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER })
  const gridRef = useRef<DataGridHandle>(null)
  const [request, setRequest] = useState<DataGridRequest>({ status: 'ready' })
  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>People</h1>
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
      <button type="button" aria-pressed={rtl} onClick={() => setRtl(!rtl)}>Right-to-left layout</button>
      <DataGrid direction={rtl ? "rtl" : "ltr"} keyboardNavigation gridRef={gridRef} pinRows request={request} pagination={paged} label="People" selection search columnFilters columnSettings={settings} resizeColumns reorderColumns
        options={{ data, columns, getRowId, keepPinnedRows: true, state: { sorting, rowSelection, pagination }, onPaginationChange: setPagination, onSortingChange: setSorting,
          onRowSelectionChange: setRowSelection }}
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
            <button type="button" aria-label={`Inspect ${row.original.name}`} onClick={() => setInspectedPerson(row.original.name)}>
              Inspect
            </button>
          </>
        )}
        renderSelectionActions={({ ids }) => (
          <button type="button" disabled={ids.length === 0} onClick={() => setInspectedSelection(ids.length)}>
            Inspect selection
          </button>
        )}
        getRowLabel={(row) => row.original.name}
      />
      {inspectedSelection > 0 && <p role="status">Inspected {inspectedSelection} selected records</p>}
      {inspectedPerson && <p role="status">Inspected {inspectedPerson}</p>}
    </main>
  )
}
