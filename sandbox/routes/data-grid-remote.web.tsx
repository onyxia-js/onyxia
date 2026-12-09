import { One, useSearchParams } from 'one'
import { captureGridQuery, createGridTable, DataGrid, getGridMatchingSelection, gridFacetFilter, resolveGridQuery, type DataGridOptions, type DataGridRequest } from 'onyxia/data-grid'
import { download, getFileCapabilities, isFileError, saveStreamAs } from 'onyxia/files'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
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
  { accessorKey: 'points', header: 'Points', size: 160, enableSorting: false, filterFn: 'inNumberRange' },
]
const getRowId = (person: Person) => person.id

const csvType = 'text/csv'
const maxCsvBytes = 1024 * 1024
const cancelExportReason = new Error('People CSV export cancelled')
const pageSizes = [10, 25, 50]
const defaultQuery: Query = {
  pagination: { pageIndex: 0, pageSize: 10 },
  sorting: [],
  globalFilter: '',
  columnFilters: [],
}

function isPointsRange(value: unknown): value is [number | null, number | null] {
  return Array.isArray(value) && value.length === 2 &&
    value.every((bound) => bound === null || (typeof bound === 'number' && Number.isFinite(bound))) &&
    (value[0] === null || value[1] === null || value[0] <= value[1])
}

function readSharedQuery(view: string | null, cursor: boolean): Query | undefined {
  if (view === null) return defaultQuery

  try {
    const table = createGridTable({ data: [], columns, getRowId, enableMultiSort: false, enableGrouping: false })
    const restored = resolveGridQuery(table, JSON.parse(view), {
      globalFilter: (value) => typeof value === 'string',
      columnFilter: (id, value) => id === 'points'
        ? isPointsRange(value)
        : id === 'team' && Array.isArray(value) && value.every((team) => typeof team === 'string'),
    })
    if (!restored) return undefined
    const { pageIndex, pageSize } = restored.pagination
    if (!pageSizes.includes(pageSize) || (!cursor && !Number.isSafeInteger(pageIndex * pageSize))) return undefined

    return {
      ...restored,
      globalFilter: typeof restored.globalFilter === 'string' ? restored.globalFilter : '',
      pagination: cursor ? { ...restored.pagination, pageIndex: 0 } : restored.pagination,
      cursors: cursor ? {} : undefined,
    }
  } catch {
    return undefined
  }
}

function filterParams(query: Query) {
  const params = new URLSearchParams({ query: query.globalFilter })
  const teams = query.columnFilters.find(({ id }) => id === 'team')?.value
  if (Array.isArray(teams)) {
    for (const team of teams) {
      if (typeof team === 'string') params.append('team', team)
    }
  }
  const range = query.columnFilters.find(({ id }) => id === 'points')?.value
  if (isPointsRange(range)) {
    const [min, max] = range
    if (min !== null) params.set('minPoints', String(min))
    if (max !== null) params.set('maxPoints', String(max))
  }
  return params
}

type SelectionRequest =
  | { selectedIds: readonly string[] }
  | { excludedIds: readonly string[] }

function requestSelection(
  query: Query,
  selection: SelectionRequest,
  { signal, format }: { signal: AbortSignal; format?: 'csv' },
) {
  const params = 'selectedIds' in selection ? new URLSearchParams() : filterParams(query)
  if (format) {
    params.set('format', format)
    params.set('sort', query.sorting[0]?.desc ? 'desc' : 'asc')
  }
  return fetch(`/data-grid-people?${params}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(selection),
    signal,
  })
}

async function collectDownload(source: ReadableStream<Uint8Array>, signal: AbortSignal) {
  let size = 0
  const bounded = source.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, output) {
      size += chunk.byteLength
      if (size > maxCsvBytes) throw new RangeError('CSV exceeds the download limit')
      output.enqueue(chunk)
    },
  }), { signal })
  return new Uint8Array(await new Response(bounded).arrayBuffer())
}

export default function RemoteGridExample() {
  const params = useSearchParams()
  const [sharedQuery] = useState(() => readSharedQuery(params.get('view'), params.get('mode') === 'cursor'))
  const [query, setQuery] = useState<Query>(sharedQuery ?? defaultQuery)
  const [searchPending, setSearchPending] = useState(false)
  const [linkStatus, setLinkStatus] = useState(sharedQuery ? '' : 'Could not open shared query')
  const [response, setResponse] = useState<{
    query: Query
    attempt: number
    status: 'error' | 'ready'
    rows: Person[]
    rowCount?: number
    rowIndexOffset?: number
    nextCursor?: string | null
    teamCounts?: [string, number][]
  }>()
  const [rowSelection, setRowSelection] = useState<Record<string, true>>({})
  const [excludedIds, setExcludedIds] = useState<ReadonlySet<string> | null>(null)
  const previewScope = excludedIds ?? rowSelection
  const [preview, setPreview] = useState<{
    scope: typeof previewScope
    message: string
    pending?: boolean
    missingIds?: readonly string[]
  }>()
  const previewButton = useRef<HTMLButtonElement>(null)
  const selectMatchingButton = useRef<HTMLButtonElement>(null)
  const previewRequest = useRef<AbortController | null>(null)
  useLayoutEffect(() => () => {
    previewRequest.current?.abort()
    previewRequest.current = null
  }, [previewScope])
  const [attempt, setAttempt] = useState(0)
  const selectionSave = useRef<AbortController | null>(null)
  const [exportStatus, setExportStatus] = useState('')
  const [preparedCsv, setPreparedCsv] = useState<{ name: string; bytes: Uint8Array }>()
  const [exporting, setExporting] = useState(false)
  useEffect(() => () => selectionSave.current?.abort(), [])
  const cursorMode = query.cursors !== undefined
  const requestStatus = response?.query === query && response.attempt === attempt
    ? response.status
    : 'loading'
  const canActOnResults = requestStatus === 'ready' && !searchPending

  useEffect(() => {
    const params = filterParams(query)
    params.set('size', String(query.pagination.pageSize))
    params.set('facets', 'team')
    params.set('sort', query.sorting[0]?.desc ? 'desc' : 'asc')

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
        const payload = await response.json() as { rows: Person[]; rowCount?: number; rowIndexOffset?: number; nextCursor?: string | null; teamCounts?: [string, number][] }
        if (controller.signal.aborted) return
        if (query === sharedQuery && !query.cursors && payload.rowCount !== undefined) {
          const lastPage = Math.max(0, Math.ceil(payload.rowCount / query.pagination.pageSize) - 1)
          if (query.pagination.pageIndex > lastPage) {
            setQuery((current) => current === query
              ? { ...current, pagination: { ...current.pagination, pageIndex: lastPage } }
              : current)
            return
          }
        }

        setResponse({ ...payload, query, attempt, status: 'ready' })
      } catch {
        if (!controller.signal.aborted) {
          setResponse((previous) => ({
            rows: previous?.rows ?? [],
            rowCount: previous?.rowCount,
            rowIndexOffset: previous?.rowIndexOffset,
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
  }, [query, attempt, sharedQuery])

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

  const loaded = response?.rows ?? []
  const loadedIds = loaded.map(getRowId)
  const matchingSelection = excludedIds ? getGridMatchingSelection(loadedIds, excludedIds) : undefined
  const selectionPreview = preview?.scope === previewScope ? preview : undefined
  const unavailableIds = selectionPreview?.missingIds

  async function previewSelection(selection: SelectionRequest) {
    if (previewRequest.current) return

    const scope = previewScope
    const controller = new AbortController()
    previewRequest.current = controller
    setPreview({ scope, message: 'Checking selection…', pending: true })
    let message: string
    let missingIds: readonly string[] | undefined

    try {
      const result = await requestSelection(query, selection, { signal: controller.signal })
      if (!result.ok) throw new Error('Selection preview failed')
      const payload = await result.json() as { count: number; missingCount?: number; missingIds?: string[] }
      const { count, missingCount } = payload
      missingIds = payload.missingIds
      message = `Server preview: ${count} ${count === 1 ? 'person' : 'people'}${missingCount ? `, ${missingCount} unavailable` : ''}`
    } catch {
      message = 'Could not preview selection'
    } finally {
      if (previewRequest.current === controller) previewRequest.current = null
    }

    if (!controller.signal.aborted) {
      setPreview((current) => current?.scope === scope ? { scope, message, missingIds } : current)
    }
  }

  function clearSelectedIds(ids: readonly string[], expected?: typeof rowSelection) {
    setRowSelection((current) => {
      if (expected && current !== expected) return current
      const next = { ...current }
      for (const id of ids) delete next[id]
      return next
    })
  }

  async function saveSelection(selection: SelectionRequest) {
    if (selectionSave.current) return

    const kind = 'selectedIds' in selection ? 'selected' : 'matching'
    const name = `${kind}-people.csv`
    const controller = new AbortController()
    selectionSave.current = controller
    setPreparedCsv(undefined)
    setExportStatus(`Preparing ${kind} people CSV…`)
    setExporting(true)
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined

    const source = new ReadableStream<Uint8Array>({
      async pull(output) {
        if (!reader) {
          const result = await requestSelection(query, selection, { format: 'csv', signal: controller.signal })
          if (!result.ok || !result.body) throw new Error('Selection export failed')
          reader = result.body.getReader()
        }

        const chunk = await reader.read()
        if (chunk.done) {
          reader.releaseLock()
          output.close()
        } else {
          output.enqueue(chunk.value)
        }
      },
      cancel() {
        controller.abort()
      },
    }, { highWaterMark: 0 })

    try {
      const result = await saveStreamAs(name, source, {
        mimeType: csvType,
        maxBytes: maxCsvBytes,
        signal: controller.signal,
      })
      if (result === 'unsupported' && getFileCapabilities().download) {
        const bytes = await collectDownload(source, controller.signal)
        controller.signal.throwIfAborted()
        setPreparedCsv({ name, bytes })
        setExportStatus('CSV is ready to download')
        return
      }

      setExportStatus(result === 'saved' ? `Saved ${kind} people` :
        result === 'cancelled' ? 'Save cancelled' : 'Saving files is unavailable')
    } catch (error) {
      const cancelled = controller.signal.reason === cancelExportReason &&
        (error === cancelExportReason || (isFileError(error) && error.code === 'E_ONYXIA_FILE_ABORTED'))
      setExportStatus(cancelled ? 'Save cancelled' : `Could not save ${kind} people`)
    } finally {
      controller.abort()
      selectionSave.current = null
      setExporting(false)
    }
  }

  function downloadPreparedCsv() {
    if (!preparedCsv) return
    try {
      if (download(preparedCsv.name, preparedCsv.bytes, { mimeType: csvType }) === 'requested') {
        setPreparedCsv(undefined)
        setExportStatus('Check your browser downloads')
      } else {
        setExportStatus('Downloading files is unavailable')
      }
    } catch {
      setExportStatus('Could not request the download')
    }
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
        searchDebounceMs={200}
        onSearchPendingChange={setSearchPending}
        selection
        pagination
        pageNavigation
        pageSizeOptions={pageSizes}
        rowIndexOffset={response?.rowIndexOffset}
        facetCounts={new Map([['team', new Map(response?.teamCounts)]])}
        renderColumnFilter={({ column }, defaults) => column.id === 'name' ? null : defaults}
        hasNextPage={cursorMode ? requestStatus === 'ready' && response?.nextCursor != null : undefined}
        getRowLabel={(row) => row.original.name}
        renderToolbar={(table, defaults) => (
          <>
            {defaults}
            <button type="button" disabled={searchPending} onClick={async () => {
              const snapshot = captureGridQuery(table)
              const link = new URL('/data-grid-remote', window.location.origin)
              if (cursorMode) {
                snapshot.query.pagination.pageIndex = 0
                link.searchParams.set('mode', 'cursor')
              }
              link.searchParams.set('view', JSON.stringify(snapshot))
              try {
                const copied = await One.Clipboard.setString(link.href)
                setLinkStatus(copied ? 'Copied query link' : 'Could not copy query link')
              } catch {
                setLinkStatus('Could not copy query link')
              }
            }}>Copy query link</button>
            <span role="status">{linkStatus}</span>
          </>
        )}
        renderSelectionSummary={(_selection, defaults) => excludedIds ? (
          <>
            <span role="status">
              All matching people selected{excludedIds.size > 0 ? `, except ${excludedIds.size}` : ''}
            </span>{' '}
            <button type="button" onClick={() => setExcludedIds(null)}>Clear selection</button>
          </>
        ) : defaults}
        renderSelectionActions={({ ids, unloadedIds }) => excludedIds ? (
          <>
            <button
              type="button"
              disabled={!canActOnResults || selectionPreview?.pending}
              onClick={() => void previewSelection({ excludedIds: [...excludedIds] })}
            >
              Preview matching selection
            </button>
            <button
              type="button"
              disabled={!canActOnResults || exporting}
              onClick={() => void saveSelection({ excludedIds: [...excludedIds] })}
            >
              Save matching people as CSV
            </button>
          </>
        ) : (
          <>
            {ids.length > 0 && (
              <>
                <button ref={previewButton} type="button" disabled={!canActOnResults || selectionPreview?.pending} onClick={() => void previewSelection({ selectedIds: ids })}>
                  Preview selected people
                </button>
                <button type="button" disabled={!canActOnResults || exporting} onClick={() => void saveSelection({ selectedIds: ids })}>
                  Save selected people as CSV
                </button>
              </>
            )}
            {unavailableIds && unavailableIds.length > 0 && (
              <button type="button" disabled={!canActOnResults} onClick={() => {
                const nextControl = unavailableIds.length < ids.length ? previewButton : selectMatchingButton
                nextControl.current?.focus()
                clearSelectedIds(unavailableIds, rowSelection)
              }}>
                Clear unavailable selection
              </button>
            )}
            {unloadedIds.length > 0 && (
              <button type="button" disabled={!canActOnResults} onClick={() => clearSelectedIds(unloadedIds)}>
                Clear unloaded selection
              </button>
            )}
            <button
              ref={selectMatchingButton}
              type="button"
              disabled={!canActOnResults || (!loaded.length && !response?.rowCount)}
              onClick={() => {
                setRowSelection({})
                setExcludedIds(new Set())
              }}
            >
              Select all matching people
            </button>
          </>
        )}
        options={{
          data: loaded,
          rowCount: cursorMode ? undefined : response?.rowCount,
          pageCount: cursorMode ? -1 : undefined,
          columns,
          getRowId,
          manualPagination: true,
          manualSorting: true,
          manualFiltering: true,
          enableMultiSort: false,
          enableGrouping: false,
          enableRowSelection: canActOnResults,
          state: { ...query, rowSelection: matchingSelection?.rowSelection ?? rowSelection },
          onRowSelectionChange: (update) => {
            if (matchingSelection) {
              setExcludedIds((current) => current && getGridMatchingSelection(loadedIds, current).updateExclusions(update))
            } else {
              setRowSelection(update)
            }
          },
          onPaginationChange: changePage,
          onSortingChange: (update) => setQuery((current) => ({
            ...current,
            sorting: typeof update === 'function' ? update(current.sorting) : update,
            pagination: { ...current.pagination, pageIndex: 0 },
            cursors: current.cursors ? {} : undefined,
          })),
          onColumnFiltersChange: (update) => {
            setExcludedIds(null)
            setQuery((current) => ({
              ...current,
              columnFilters: typeof update === 'function' ? update(current.columnFilters) : update,
              pagination: { ...current.pagination, pageIndex: 0 },
              cursors: current.cursors ? {} : undefined,
            }))
          },
          onGlobalFilterChange: (update) => {
            setExcludedIds(null)
            setQuery((current) => ({
              ...current,
              globalFilter: String((typeof update === 'function' ? update(current.globalFilter) : update) ?? ''),
              pagination: { ...current.pagination, pageIndex: 0 },
              cursors: current.cursors ? {} : undefined,
            }))
          },
        }}
      />
      {exportStatus && <p role="status">{exportStatus}</p>}
      {preparedCsv && <button type="button" onClick={downloadPreparedCsv}>Download prepared CSV</button>}
      {exporting && (
        <button type="button" onClick={() => selectionSave.current?.abort(cancelExportReason)}>
          Cancel CSV export
        </button>
      )}
      {selectionPreview && <p role="status">{selectionPreview.message}</p>}
    </main>
  )
}
