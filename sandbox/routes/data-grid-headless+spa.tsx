import { useSearchParams, type VirtualListHandle } from 'one'
import { VirtualList } from 'one/ui'
import { useGridKeyboard, useDataGrid, type DataGridOptions } from 'onyxia/data-grid'
import { useSnapshot } from 'onyxia/valtio'
import { useRef, useState } from 'react'
import { people, type Person } from '../components/grid-people'

const options: DataGridOptions<Person> = {
  data: people.slice(0, 120),
  columns: [
    { accessorKey: 'name', header: 'Name', size: 180 },
    { accessorKey: 'team', header: 'Team', size: 130 },
  ],
  getRowId: (person) => person.id,
}
const hidden = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' } as const

export default function HeadlessPeopleGrid() {
  const params = useSearchParams()
  const compactOnRemove = params.has('compact-on-remove')
  const [view, setView] = useState(options)
  const { table, state$ } = useDataGrid(view)
  const { sorting } = useSnapshot(state$)
  const listRef = useRef<VirtualListHandle>(null)
  const [inspected, setInspected] = useState('')
  const [targetId, setTargetId] = useState('1')
  const rows = table.getRowModel().rows
  const columns = table.getVisibleLeafColumns()
  const keyboard = useGridKeyboard({
    rows,
    columns: columns.map(({ id }) => id),
    listRef,
    recoverRow: compactOnRemove ? () => rows.at(-1)?.id : undefined,
  })

  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Custom people grid</h1>
      <span {...keyboard.beforeGrid} style={hidden} />
      <div {...keyboard.grid} role="grid" aria-label="Custom people">
        <div role="row" style={{ display: 'flex' }}>
          {columns.map((column) => {
            const sort = sorting.find(({ id }) => id === column.id)
            const direction = sort && (sort.desc ? 'desc' : 'asc')
            const label = String(column.columnDef.header)
            return (
              <div key={column.id} role="columnheader" style={{ width: column.getSize() }}>
                <button type="button" onClick={() => column.toggleSorting()}>
                  {direction ? `${label} (${direction === 'asc' ? 'ascending' : 'descending'})` : label}
                </button>
              </div>
            )
          })}
        </div>
        <VirtualList
          ref={listRef}
          items={rows}
          itemKey={(row) => row.id}
          estimatedRowHeight={40}
          onRange={keyboard.rangeChanged}
          style={{ height: 280 }}
          renderItem={(row) => (
            <div {...keyboard.row} role="row" style={{ height: 40, display: 'flex' }}>
              {row.getVisibleCells().map((cell) => (
                <div
                  key={cell.id}
                  {...keyboard.cell(row.id, cell.column.id)}
                  role="gridcell"
                  data-testid={`custom-cell-${row.id}-${cell.column.id}`}
                  style={{ width: cell.column.getSize() }}
                >
                  {cell.column.id === 'name' ? (
                    <button
                      type="button"
                      aria-label={`${compactOnRemove ? 'Remove' : 'Inspect'} ${row.original.name}`}
                      onClick={() => {
                        if (compactOnRemove) {
                          setView((current) => ({
                            ...current,
                            data: current.data.filter((person) => person.id !== row.id),
                            columns: options.columns.slice(1),
                          }))
                        } else {
                          setInspected(row.original.name)
                        }
                      }}
                    >
                      {row.original.name}
                    </button>
                  ) : String(cell.getValue())}
                </div>
              ))}
            </div>
          )}
        />
      </div>
      <span {...keyboard.afterGrid} style={hidden} />
      <form onSubmit={(event) => {
        event.preventDefault()
        keyboard.focus(targetId, 'name')
      }}>
        <label>
          Person row ID
          <input inputMode="numeric" value={targetId} onChange={(event) => setTargetId(event.currentTarget.value)} />
        </label>
        <button type="submit">Focus person by ID</button>
      </form>
      {inspected && <p role="status">Inspected {inspected}</p>}
    </main>
  )
}
