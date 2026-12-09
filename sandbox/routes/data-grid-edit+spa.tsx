import { One, useSearchParams } from 'one'
import { DataGrid, type DataGridHandle, type DataGridOptions, useGridCellEditor } from 'onyxia/data-grid'
import { useRef, useState } from 'react'
import { people, type Person } from '../components/grid-people'

const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 250 },
]
const initialRows = people.slice(0, 120)
const getRowId = (row: Person) => row.id

export default function EditableGridExample() {
  const params = useSearchParams()
  const [data, setData] = useState(initialRows)
  const [moveAnnouncement, setMoveAnnouncement] = useState('')
  const directEdit = params.has('direct-edit')
  const showDirty = params.has('dirty-edit')
  const trimDirty = params.has('trim-dirty')
  const showSaveResult = params.has('save-result')
  const simulateConflict = params.has('save-conflict')
  const serverNames = useRef(new Map<string, string>())
  const [saveResult, setSaveResult] = useState('')
  const [pasteError, setPasteError] = useState('')
  const pasteAttempt = useRef(0)
  const grid = useRef<DataGridHandle>(null)
  const draftToFocus = useRef<string | null>(null)
  const editor = useGridCellEditor<string>(async ({ rowId, value }, signal, baseline) => {
    const name = value.trim()
    if (name.length < 2) throw new Error('Enter at least two characters')
    await new Promise<void>((resolve) => setTimeout(resolve, showSaveResult ? 30_000 : 500))
    if (!signal.aborted) {
      if (simulateConflict) {
        const currentName = serverNames.current.get(rowId) ?? initialRows.find((row) => row.id === rowId)?.name
        if (currentName !== baseline) throw new Error('This name changed while you were editing')
        serverNames.current.set(rowId, name)
      }
      setData((rows) => rows.map((row) => row.id === rowId ? { ...row, name } : row))
    }
  }, trimDirty ? { isEqual: (baseline, draft) => baseline.trim() === draft.trim() } : undefined)

  function startDraft(rowId: string, columnId: string, value: string, baseline = value) {
    pasteAttempt.current++
    setPasteError('')
    draftToFocus.current = rowId
    editor.begin({ rowId, columnId, value }, { baseline })
  }

  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Edit people</h1>
      {showDirty && editor.dirty && <p role="status" data-testid="unsaved-edit">Unsaved edit</p>}
      {showSaveResult && saveResult && <p role="status" data-testid="edit-save-result">{saveResult}</p>}
      <button type="button" onClick={() => grid.current?.scrollToRow('1', { animated: false })}>Jump to first person</button>
      <button type="button" onClick={() => grid.current?.scrollToRow('120', { animated: false })}>Jump to last person</button>
      {simulateConflict && (
        <button type="button" onClick={() => {
          const name = 'Updated on server'
          serverNames.current.set('1', name)
          setData((rows) => rows.map((row) => row.id === '1' ? { ...row, name } : row))
        }}>Simulate server update</button>
      )}
      <DataGrid
        gridRef={grid}
        label="Editable people"
        keyboardNavigation
        focusNearestRow={params.has('nearest-focus')}
        recoverFocusedRow={params.has('team-focus') ? (rowId, table) => {
          const team = initialRows.find((row) => row.id === rowId)?.team
          return table.getCenterRows().find((row) => row.original.team === team)?.id
        } : undefined}
        getRowLabel={(row) => row.original.name}
        onEditCell={directEdit ? (cell) => {
          if (cell.row.id !== '1' || cell.column.id !== 'name' || editor.edit) return false
          startDraft(cell.row.id, cell.column.id, cell.row.original.name)
          return true
        } : undefined}
        onPasteText={One.platform !== 'web' ? undefined : (cell, value) => {
          if (cell.column.id !== 'name' || editor.edit) return false
          startDraft(cell.row.id, cell.column.id, value, cell.row.original.name)
          return true
        }}
        onPasteCell={One.platform === 'web' ? undefined : (cell, source) => {
          if (cell.column.id !== 'name' || editor.edit) return false
          const attempt = ++pasteAttempt.current
          setPasteError('')
          void One.Clipboard.getString().then((value) => {
            if (!value || pasteAttempt.current !== attempt ||
                source.ownerDocument.activeElement !== source) return
            startDraft(cell.row.id, cell.column.id, value, cell.row.original.name)
          }, () => {
            if (pasteAttempt.current === attempt && source.ownerDocument.activeElement === source) {
              setPasteError('Could not read clipboard')
            }
          })
          return true
        }}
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
            if (directEdit && row.id === '1') return row.name
            return (
              <button type="button" aria-label={`Edit ${row.name}`}
                onClick={() => startDraft(row.id, cell.column.id, row.name)}
              >
                {row.name}
              </button>
            )
          }
          const address = { rowId: edit.rowId, columnId: edit.columnId }
          const saving = edit.status === 'saving'

          function cancelEdit() {
            editor.cancel()
            grid.current?.focusCell(address)
          }

          async function saveEdit(source: HTMLDivElement) {
            if (saving) return
            if (showSaveResult) setSaveResult('Waiting for save')
            const saved = await editor.commit()
            if (showSaveResult) setSaveResult(saved ? 'Save completed' : 'Save ended without applying')
            if (saved && source.contains(source.ownerDocument.activeElement)) {
              grid.current?.focusCell(address)
            }
          }

          return (
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
              onKeyDown={(event) => {
                if (event.defaultPrevented || event.nativeEvent.isComposing) return
                if (event.key === 'Escape') {
                  event.preventDefault()
                  cancelEdit()
                } else if (event.key === 'Enter' && event.target === event.currentTarget.querySelector('input')) {
                  event.preventDefault()
                  void saveEdit(event.currentTarget)
                }
              }}
            >
              <input aria-label="Draft name" value={edit.value} readOnly={saving}
                aria-invalid={edit.status === 'error'}
                aria-describedby={edit.status === 'error' ? 'name-edit-error' : undefined}
                ref={(input) => {
                  if (input && draftToFocus.current === row.id) {
                    draftToFocus.current = null
                    input.focus()
                  }
                }}
                onChange={(event) => editor.setValue(event.currentTarget.value)} />
              <button type="button" aria-disabled={saving} onClick={(event) => {
                const container = event.currentTarget.parentElement
                if (container) void saveEdit(container)
              }}>
                {saving ? 'Saving name' : 'Save name'}
              </button>
              <button type="button" onClick={cancelEdit}>Cancel edit</button>
              {edit.status === 'error' && (
                <p id="name-edit-error" role="alert" data-testid="name-edit-error">
                  {edit.error instanceof Error ? edit.error.message : 'Could not save name'}
                </p>
              )}
            </div>
          )
        }}
      />
      {pasteError && <p role="alert">{pasteError}</p>}
      {moveAnnouncement && (
        <p role="status" data-testid="people-move-announcement">{moveAnnouncement}</p>
      )}
    </main>
  )
}
