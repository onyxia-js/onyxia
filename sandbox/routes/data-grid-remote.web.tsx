import { DataGrid, type DataGridOptions, type DataGridRequest } from 'onyxia/data-grid'
import { useEffect, useState } from 'react'
import type { Person } from '../components/grid-people'

type Query = {
  pagination: { pageIndex: number; pageSize: number }
  sorting: { id: string; desc: boolean }[]
  globalFilter: string
}

const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 180 },
  { accessorKey: 'team', header: 'Team', size: 160, enableSorting: false },
]
const getRowId = (person: Person) => person.id

export default function RemoteGridExample() {
  const [query, setQuery] = useState<Query>({
    pagination: { pageIndex: 0, pageSize: 10 },
    sorting: [],
    globalFilter: '',
  })
  const [response, setResponse] = useState<{
    query: Query
    attempt: number
    status: 'error' | 'ready'
    rows: Person[]
    rowCount?: number
  }>()
  const [rowSelection, setRowSelection] = useState<Record<string, true>>({})
  const [attempt, setAttempt] = useState(0)
  const requestStatus = response?.query === query && response.attempt === attempt
    ? response.status
    : 'loading'

  useEffect(() => {
    const params = new URLSearchParams({
      page: String(query.pagination.pageIndex),
      size: String(query.pagination.pageSize),
      query: query.globalFilter,
      sort: query.sorting[0]?.desc ? 'desc' : 'asc',
    })
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`/data-grid-people?${params}`, { signal: controller.signal })
        if (!response.ok) throw new Error(`People request failed: ${response.status}`)
        const payload = await response.json() as { rows: Person[]; rowCount: number }
        if (controller.signal.aborted) return
        setResponse({ ...payload, query, attempt, status: 'ready' })
      } catch {
        if (!controller.signal.aborted) {
          setResponse((previous) => ({
            rows: previous?.rows ?? [],
            rowCount: previous?.rowCount,
            query,
            attempt,
            status: 'error',
          }))
        }
      }
    }
    void load()
    return () => controller.abort()
  }, [query, attempt])

  const request: DataGridRequest = requestStatus === 'error'
    ? {
        status: 'error',
        message: 'Could not load people',
        retry: () => setAttempt((current) => current + 1),
      }
    : { status: requestStatus }

  return (
    <main style={{ padding: 12 }}>
      <h1>People from the server</h1>
      <DataGrid
        label="Remote people"
        request={request}
        search
        selection
        pagination
        pageNavigation
        getRowLabel={(row) => row.original.name}
        options={{
          data: response?.rows ?? [],
          rowCount: response?.rowCount,
          columns,
          getRowId,
          manualPagination: true,
          manualSorting: true,
          manualFiltering: true,
          enableMultiSort: false,
          enableRowSelection: requestStatus === 'ready',
          state: { ...query, rowSelection },
          onRowSelectionChange: setRowSelection,
          onPaginationChange: (update) => setQuery((current) => ({
            ...current,
            pagination: typeof update === 'function' ? update(current.pagination) : update,
          })),
          onSortingChange: (update) => setQuery((current) => ({
            ...current,
            sorting: typeof update === 'function' ? update(current.sorting) : update,
            pagination: { ...current.pagination, pageIndex: 0 },
          })),
          onGlobalFilterChange: (update) => setQuery((current) => ({
            ...current,
            globalFilter: String((typeof update === 'function' ? update(current.globalFilter) : update) ?? ''),
            pagination: { ...current.pagination, pageIndex: 0 },
          })),
        }}
      />
    </main>
  )
}
