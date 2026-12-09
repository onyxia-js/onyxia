import { DataGrid, type DataGridHandle, type DataGridOptions, useGridCellEditor } from 'onyxia/data-grid'
import { useRef, useState } from 'react'
import { people, type Person } from '../components/grid-people'

const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 250 },
]
const initialRows = people.slice(0, 120)
const getRowId = (row: Person) => row.id

export default function EditableGridExample() {
  const [data, setData] = useState(initialRows)
  const [moveAnnouncement, setMoveAnnouncement] = useState('')
  const grid = useRef<DataGridHandle>(null)
  const editor = useGridCellEditor<string>(async ({ rowId, value }, signal) => {
    const name = value.trim()
    if (name.length < 2) throw new Error('Enter at least two characters')
    await new Promise<void>((resolve) => setTimeout(resolve, 500))
    if (!signal.aborted) {
      setData((rows) => rows.map((row) => row.id === rowId ? { ...row, name } : row))
    }
  })

  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Edit people</h1>
      <button type="button" onClick={() => grid.current?.scrollToRow('1', { animated: false })}>Jump to first person</button>
      <button type="button" onClick={() => grid.current?.scrollToRow('120', { animated: false })}>Jump to last person</button>
      <DataGrid
        gridRef={grid}
        label="Editable people"
        keyboardNavigation
        getRowLabel={(row) => row.original.name}
        onRowReorder={(next, move) => {
          setData(next)
          setMoveAnnouncement(`Moved ${next[move.to].name} to position ${move.to + 1}`)
        }}
        options={{ data, columns, getRowId }}
        rowActionsWidth={220}
        renderRowActions={(row, _table, defaults) => (
          <>
            {defaults}
            <button type="button" aria-label={`Remove ${row.original.name}`} onClick={() => {
              if (editor.edit?.rowId === row.id) editor.cancel()
              setData((rows) => rows.filter((person) => person.id !== row.id))
            }}>Remove</button>
          </>
        )}
        renderCell={(cell) => {
          const row = cell.row.original
          const edit = editor.edit
          if (!edit || edit.rowId !== row.id || edit.columnId !== cell.column.id) {
            return (
              <button type="button" aria-label={`Edit ${row.name}`}
                onClick={() => editor.begin({ rowId: row.id, columnId: cell.column.id, value: row.name })}
              >
                {row.name}
              </button>
            )
          }
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <input aria-label="Draft name" value={edit.value} disabled={edit.status === 'saving'}
                onChange={(event) => editor.setValue(event.currentTarget.value)} />
              <button type="button" disabled={edit.status === 'saving'} onClick={() => void editor.commit()}>
                Save name
              </button>
              <button type="button" onClick={editor.cancel}>Cancel edit</button>
              {edit.status === 'error' && (
                <p role="alert" data-testid="name-edit-error">
                  {edit.error instanceof Error ? edit.error.message : 'Could not save name'}
                </p>
              )}
            </div>
          )
        }}
      />
      {moveAnnouncement && (
        <p role="status" data-testid="people-move-announcement">{moveAnnouncement}</p>
      )}
    </main>
  )
}
