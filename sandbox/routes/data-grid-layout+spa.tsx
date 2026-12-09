import { One } from 'one'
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

function loadLayout(): { layout?: GridColumnLayout; message?: string } {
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
  const [restored] = useState(loadLayout)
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
          ...options,
          initialState: resetKey === 0 ? restored.layout : undefined,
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
