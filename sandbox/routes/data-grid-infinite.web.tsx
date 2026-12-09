import { DataGrid, type DataGridOptions, type DataGridRequest } from 'onyxia/data-grid'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Person } from '../components/grid-people'

type Batch = { rows: Person[]; nextCursor: string | null }

const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 180 },
  { accessorKey: 'team', header: 'Team', size: 140 },
]

export default function InfinitePeopleGrid() {
  const [batch, setBatch] = useState<Batch>({ rows: [], nextCursor: null })
  const [request, setRequest] = useState<DataGridRequest>({ status: 'loading' })
  const pending = useRef<AbortController | null>(null)
  const loadedCursors = useRef(new Set<string | undefined>())

  const requestPage = useCallback(async function fetchPage(after?: string) {
    if (pending.current || loadedCursors.current.has(after)) return

    const controller = new AbortController()
    pending.current = controller
    setRequest({ status: 'loading' })

    try {
      const params = new URLSearchParams({ mode: 'cursor', size: '25' })
      if (after !== undefined) params.set('after', after)

      const response = await fetch(`/data-grid-people?${params}`, {
        signal: controller.signal,
      })
      if (!response.ok) throw new Error('Could not load a page of people')

      const next = await response.json() as Batch
      if (controller.signal.aborted) return

      loadedCursors.current.add(after)
      setBatch((current) => ({
        rows: after === undefined ? next.rows : [...current.rows, ...next.rows],
        nextCursor: next.nextCursor,
      }))
      setRequest({ status: 'ready' })
    } catch {
      if (!controller.signal.aborted) {
        setRequest({
          status: 'error',
          message: 'Could not load more people',
          retry: () => void fetchPage(after),
        })
      }
    } finally {
      if (pending.current === controller) pending.current = null
    }
  }, [])

  useEffect(() => {
    void requestPage()
    return () => {
      pending.current?.abort()
      pending.current = null
    }
  }, [requestPage])

  return (
    <main style={{ padding: 12 }}>
      <h1>People loaded in batches</h1>
      <DataGrid
        label="People batches"
        height={260}
        request={request}
        selection
        getRowLabel={(row) => row.original.name}
        options={{
          data: batch.rows,
          columns,
          getRowId: (row) => row.id,
          manualPagination: true,
          enableSorting: false,
        }}
        loadMore={{
          hasMore: batch.nextCursor !== null,
          load: () => {
            if (batch.nextCursor !== null) void requestPage(batch.nextCursor)
          },
        }}
      />
    </main>
  )
}
