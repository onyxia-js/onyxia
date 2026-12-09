import { DataGrid, type DataGridOptions } from 'onyxia/data-grid'
import { useState } from 'react'
import { people, type Person } from '../components/grid-people'

const initial = people.slice(0, 120)
const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 125 },
  { accessorKey: 'team', header: 'Team', size: 105 },
]
const getRowId = (person: Person) => person.id

export default function ReorderPeople() {
  const [data, setData] = useState(initial)
  const [announcement, setAnnouncement] = useState('')
  const [lockPerson, setLockPerson] = useState(false)
  const lockedIndex = data.findIndex((person) => person.id === '2')
  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Reorder people</h1>
      <button type="button" aria-pressed={lockPerson} onClick={() => setLockPerson(!lockPerson)}>
        Keep Person 0002 in place
      </button>
      <DataGrid
        label="Reorder people"
        options={{ data, columns, getRowId }}
        getRowLabel={(row) => row.original.name}
        keyboardNavigation
        dragRows
        rowHeight={48}
        rowActionsWidth={156}
        rowReorderPolicy={lockPerson ? {
          isDisabled: (row) => row.id === '2',
          canMove: (_row, from, to) => (from < lockedIndex) === (to < lockedIndex) && to !== lockedIndex,
        } : undefined}
        onRowReorder={(next, move) => {
          setData(next)
          setAnnouncement(`Moved ${next[move.to].name} to position ${move.to + 1} with ${move.input}`)
        }}
      />
      <p role="status" data-testid="grid-drag-announcement">{announcement}</p>
    </main>
  )
}
