import { DataGrid, gridFacetFilter, type DataGridOptions, type DataGridRequest } from 'onyxia/data-grid'
import { useEffect, useState } from 'react'
import type { Person } from '../components/grid-people'

type Query = {
  pagination: { pageIndex: number; pageSize: number }
  sorting: { id: string; desc: boolean }[]
  globalFilter: string
  columnFilters: { id: string; value: unknown }[]
  cursors?: Readonly<Record<number, string>>
}

const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 180 },
  { accessorKey: 'team', header: 'Team', size: 160, enableSorting: false, filterFn: gridFacetFilter },
]
const getRowId = (person: Person) => person.id

export default function RemoteGridExample() {
  const [query, setQuery] = useState<Query>({
    pagination: { pageIndex: 0, pageSize: 10 },
    sorting: [],
    globalFilter: '',
    columnFilters: [],
  })
  const [response, setResponse] = useState<{
    query: Query
    attempt: number
    status: 'error' | 'ready'
    rows: Person[]
    rowCount?: number
    nextCursor?: string | null
    teamCounts?: [string, number][]
  }>()
  const [rowSelection, setRowSelection] = useState<Record<string, true>>({})
  const [attempt, setAttempt] = useState(0)
  const cursorMode = query.cursors !== undefined
  const requestStatus = response?.query === query && response.attempt === attempt
    ? response.status
    : 'loading'

  useEffect(() => {
    const params = new URLSearchParams({
      size: String(query.pagination.pageSize),
      query: query.globalFilter,
      facets: 'team',
      sort: query.sorting[0]?.desc ? 'desc' : 'asc',
    })
    const teams = query.columnFilters.find(({ id }) => id === 'team')?.value
    if (Array.isArray(teams)) {
      for (const team of teams) {
        if (typeof team === 'string') params.append('team', team)
      }
    }

    if (query.cursors) {
      params.set('mode', 'cursor')
      const after = query.cursors[query.pagination.pageIndex]
      if (after !== undefined) params.set('after', after)
    } else {
      params.set('page', String(query.pagination.pageIndex))
    }

    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`/data-grid-people?${params}`, { signal: controller.signal })
        if (!response.ok) throw new Error(`People request failed: ${response.status}`)
        const payload = await response.json() as { rows: Person[]; rowCount?: number; nextCursor?: string | null; teamCounts?: [string, number][] }
        if (controller.signal.aborted) return
        setResponse({ ...payload, query, attempt, status: 'ready' })
      } catch {
        if (!controller.signal.aborted) {
          setResponse((previous) => ({
            rows: previous?.rows ?? [],
            rowCount: previous?.rowCount,
            nextCursor: previous?.nextCursor,
            teamCounts: previous?.teamCounts,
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

  function changePage(update: Query['pagination'] | ((current: Query['pagination']) => Query['pagination'])) {
    setQuery((current) => {
      const pagination = typeof update === 'function' ? update(current.pagination) : update
      if (!current.cursors) return { ...current, pagination }
      if (pagination.pageSize !== current.pagination.pageSize) {
        return { ...current, pagination: { ...pagination, pageIndex: 0 }, cursors: {} }
      }

      const page = pagination.pageIndex
      if (page === 0 || current.cursors[page] !== undefined) return { ...current, pagination }
      if (page !== current.pagination.pageIndex + 1 || response?.query !== current || response.status !== 'ready' || !response.nextCursor) {
        return current
      }

      return { ...current, pagination, cursors: { ...current.cursors, [page]: response.nextCursor } }
    })
  }

  return (
    <main style={{ padding: 12 }}>
      <h1>People from the server</h1>
      <button
        type="button"
        aria-pressed={cursorMode}
        onClick={() => setQuery((current) => ({
          ...current,
          pagination: { ...current.pagination, pageIndex: 0 },
          cursors: current.cursors ? undefined : {},
        }))}
      >
        Use cursor pagination
      </button>
      <DataGrid
        label="Remote people"
        request={request}
        search
        selection
        pagination
        pageNavigation
        facetCounts={new Map([['team', new Map(response?.teamCounts)]])}
        renderColumnFilter={({ column }, defaults) => column.id === 'team' ? defaults : null}
        hasNextPage={cursorMode ? requestStatus === 'ready' && response?.nextCursor != null : undefined}
        getRowLabel={(row) => row.original.name}
        options={{
          data: response?.rows ?? [],
          rowCount: cursorMode ? undefined : response?.rowCount,
          pageCount: cursorMode ? -1 : undefined,
          columns,
          getRowId,
          manualPagination: true,
          manualSorting: true,
          manualFiltering: true,
          enableMultiSort: false,
          enableRowSelection: requestStatus === 'ready',
          state: { ...query, rowSelection },
          onRowSelectionChange: setRowSelection,
          onPaginationChange: changePage,
          onSortingChange: (update) => setQuery((current) => ({
            ...current,
            sorting: typeof update === 'function' ? update(current.sorting) : update,
            pagination: { ...current.pagination, pageIndex: 0 },
            cursors: current.cursors ? {} : undefined,
          })),
          onColumnFiltersChange: (update) => setQuery((current) => ({
            ...current,
            columnFilters: typeof update === 'function' ? update(current.columnFilters) : update,
            pagination: { ...current.pagination, pageIndex: 0 },
            cursors: current.cursors ? {} : undefined,
          })),
          onGlobalFilterChange: (update) => setQuery((current) => ({
            ...current,
            globalFilter: String((typeof update === 'function' ? update(current.globalFilter) : update) ?? ''),
            pagination: { ...current.pagination, pageIndex: 0 },
            cursors: current.cursors ? {} : undefined,
          })),
        }}
      />
    </main>
  )
}
