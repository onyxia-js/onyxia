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
  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Reorder people</h1>
      <DataGrid
        label="Reorder people"
        options={{ data, columns, getRowId }}
        getRowLabel={(row) => row.original.name}
        keyboardNavigation
        dragRows
        rowHeight={48}
        rowActionsWidth={156}
        onRowReorder={(next, move) => {
          setData(next)
          setAnnouncement(`Moved ${next[move.to].name} to position ${move.to + 1} with ${move.input}`)
        }}
      />
      <p role="status" data-testid="grid-drag-announcement">{announcement}</p>
    </main>
  )
}
