import { DataGrid, type DataGridOptions, type DataGridRequest } from 'onyxia/data-grid'
import { useEffect, useState } from 'react'
import { people, type Person } from '../components/grid-people'

const rows = people.slice(0, 60)
const refreshedRows = rows.map((person, index) => index === 0 ? { ...person, name: 'Updated person' } : person)
const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 180 },
  { accessorKey: 'team', header: 'Team', size: 130 },
]
const getRowId = (person: Person) => person.id

export default function RefreshPeople() {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState(0)
  const [startEmpty, setStartEmpty] = useState(false)

  function refresh() {
    setAttempt((current) => current === settled ? current + 1 : current)
  }

  useEffect(() => {
    if (attempt === settled) return
    const timer = setTimeout(() => setSettled(attempt), 500)
    return () => clearTimeout(timer)
  }, [attempt, settled])

  const request: DataGridRequest = attempt !== settled
    ? { status: 'loading' }
    : settled === 1
      ? { status: 'error', message: 'Could not refresh people', retry: refresh }
      : { status: 'ready' }

  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Refresh people</h1>
      <button type="button" aria-pressed={startEmpty} onClick={() => setStartEmpty(!startEmpty)}>
        Start with no rows
      </button>
      <DataGrid
        label="Refresh people"
        options={{ data: settled >= 2 ? refreshedRows : startEmpty ? [] : rows, columns, getRowId }}
        getRowLabel={(row) => row.original.name}
        selection
        request={request}
        refresh={{ refresh }}
      />
    </main>
  )
}
