import { One, useSearchParams } from 'one'
import {
  captureGridColumnLayout,
  createGridTable,
  DataGrid,
  resolveGridColumnLayout,
  type DataGridOptions,
  type GridColumnLayout,
} from 'onyxia/data-grid'
import { useState } from 'react'
import { people, type Person } from '../components/grid-people'

const layoutKey = 'sandbox.people-column-layout'
const options: DataGridOptions<Person> = {
  data: people.slice(0, 100),
  columns: [
    { accessorKey: 'name', header: 'Name', size: 160, minSize: 100, maxSize: 260 },
    { accessorKey: 'team', header: 'Team', size: 140 },
    { accessorKey: 'points', header: 'Points', size: 110, enableResizing: false },
  ],
  getRowId: (row) => row.id,
}

const expandedOptions: DataGridOptions<Person> = {
  ...options,
  columns: [
    ...options.columns.slice(0, 1),
    { accessorKey: 'id', header: 'ID', size: 80 },
    ...options.columns.slice(1),
  ],
}

const pinnedOptions: DataGridOptions<Person> = {
  ...expandedOptions,
  initialState: { columnPinning: { start: ['id', 'name'], end: [] } },
}

function loadLayout(options: DataGridOptions<Person>): { layout?: GridColumnLayout; message?: string } {
  try {
    const saved = One.Storage.getItem(layoutKey)
    if (saved === null) return {}
    const layout = resolveGridColumnLayout(createGridTable(options), JSON.parse(saved))
    return layout ? { layout } : { message: 'Could not restore column layout' }
  } catch {
    return { message: 'Could not restore column layout' }
  }
}

export default function GridLayoutExample() {
  const params = useSearchParams()
  const gridOptions = params.has('pinned-column')
    ? pinnedOptions
    : params.has('added-column') ? expandedOptions : options
  const [restored] = useState(() => loadLayout(gridOptions))
  const [resetKey, setResetKey] = useState(0)
  const [message, setMessage] = useState(restored.message)

  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>People column layout</h1>
      <button type="button" onClick={() => {
        try {
          One.Storage.removeItem(layoutKey)
          setResetKey((key) => key + 1)
          setMessage('Restored default column layout')
        } catch {
          setMessage('Could not reset column layout')
        }
      }}>Forget saved layout</button>
      <DataGrid
        key={resetKey}
        label="People layout"
        options={{
          ...gridOptions,
          initialState: (resetKey === 0 ? restored.layout : undefined) ?? gridOptions.initialState,
        }}
        columnSettings
        resizeColumns
        reorderColumns
        renderFooter={(table, defaults) => (
          <>
            {defaults}
            <button type="button" onClick={() => {
              try {
                One.Storage.setItem(layoutKey, JSON.stringify(captureGridColumnLayout(table)))
                setMessage('Saved column layout')
              } catch {
                setMessage('Could not save column layout')
              }
            }}>Save column layout</button>
          </>
        )}
      />
      {message && <p role="status" data-testid="column-layout-status">{message}</p>}
    </main>
  )
}
