import { useSearchParams } from 'one'
import { DataGrid, useGridRequest, type DataGridOptions } from 'onyxia/data-grid'
import { useCallback, useRef, useState } from 'react'
import { people, type Person } from '../components/grid-people'

const rows = people.slice(0, 60)
const refreshedRows = rows.map((person, index) => index === 0 ? { ...person, name: 'Updated person' } : person)
const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 180 },
  { accessorKey: 'team', header: 'Team', size: 130 },
]
const getRowId = (person: Person) => person.id

export default function RefreshPeople() {
  const revalidateOnMount = useSearchParams().has('revalidate')
  const attempts = useRef(0)
  const [startEmpty, setStartEmpty] = useState(false)
  const load = useCallback(async (_query: null, signal: AbortSignal) => {
    const attempt = ++attempts.current
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', abort)
        resolve()
      }, 500)
      function abort() {
        clearTimeout(timer)
        reject(signal.reason)
      }
      signal.addEventListener('abort', abort, { once: true })
    })
    if (attempt === 1) throw new Error('Refresh failed')
    return refreshedRows
  }, [])
  const { data, request, reload } = useGridRequest(null, load, 'Could not refresh people', {
    initialData: rows,
    revalidateOnMount,
  })

  const displayedRows = startEmpty && data === rows ? [] : data ?? []

  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Refresh people</h1>
      <button type="button" aria-pressed={startEmpty} onClick={() => setStartEmpty(!startEmpty)}>
        Start with no rows
      </button>
      <DataGrid
        label="Refresh people"
        options={{ data: displayedRows, columns, getRowId }}
        getRowLabel={(row) => row.original.name}
        selection
        request={request}
        refresh={{ refresh: reload }}
      />
    </main>
  )
}
