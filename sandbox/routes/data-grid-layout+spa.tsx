import { functionalUpdate } from '@tanstack/table-core'
import { One, useSearchParams } from 'one'
import {
  captureGridColumnLayout,
  captureGridQuery,
  captureGridView,
  createGridTable,
  DataGrid,
  getGridColumnSettings,
  useGridColumnWidthDraft,
  resolveGridColumnLayout,
  resolveGridView,
  type DataGridOptions,
  type GridColumnLayout,
  type GridColumnSettings,
  type GridTable,
  type GridView,
} from 'onyxia/data-grid'
import { useState } from 'react'
import { people, type Person } from '../components/grid-people'

const layoutKey = 'sandbox.people-column-layout'
const viewKey = 'sandbox.people-grid-view'
const options: DataGridOptions<Person> = {
  data: people.slice(0, 100),
  columns: [
    { accessorKey: 'name', header: 'Name', size: 160, minSize: 100, maxSize: 260 },
    { accessorKey: 'team', header: 'Team', size: 140 },
    { accessorKey: 'points', header: 'Points', size: 110, enableResizing: false },
  ],
  getRowId: (row) => row.id,
}

const expandedOptions: DataGridOptions<Person> = {
  ...options,
  columns: [
    ...options.columns.slice(0, 1),
    { accessorKey: 'id', header: 'ID', size: 80 },
    ...options.columns.slice(1),
  ],
}

const pinnedOptions: DataGridOptions<Person> = {
  ...expandedOptions,
  initialState: { columnPinning: { start: ['id', 'name'], end: [] } },
}

function loadLayout(table: GridTable<Person>): { layout?: GridColumnLayout; message?: string } {
  try {
    const saved = One.Storage.getItem(layoutKey)
    if (saved === null) return {}
    const layout = resolveGridColumnLayout(table, JSON.parse(saved))
    return layout ? { layout } : { message: 'Could not restore column layout' }
  } catch {
    return { message: 'Could not restore column layout' }
  }
}

function WidthEditor({ settings }: { settings: GridColumnSettings }) {
  const draft = useGridColumnWidthDraft('name', settings)

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <input
        aria-label="Width of name in pixels"
        aria-invalid={draft.invalid || undefined}
        disabled={!draft.editable}
        inputMode="decimal"
        value={draft.text}
        onChange={(event) => draft.setText(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.defaultPrevented || event.nativeEvent.isComposing) return
          if (event.key === 'Enter') {
            event.preventDefault()
            draft.apply()
          } else if (event.key === 'Escape' && draft.discard()) {
            event.preventDefault()
          }
        }}
      />
      <button type="button" aria-disabled={!draft.canApply} onClick={draft.apply}>Apply name width</button>
    </div>
  )
}

export default function GridLayoutExample() {
  const params = useSearchParams()
  const savedView = params.has('saved-view')
  const customWidth = params.has('custom-width')
  const gridOptions = params.has('pinned-column')
    ? pinnedOptions
    : params.has('added-column') ? expandedOptions : options
  const [initial] = useState(() => {
    const table = createGridTable(gridOptions)
    const defaults = captureGridColumnLayout(table).layout
    const restored = loadLayout(table)
    return {
      defaults,
      layout: restored.layout ?? defaults,
      query: captureGridQuery(table).query,
      message: restored.message,
    }
  })
  const [view, setView] = useState<GridView>({ ...initial.layout, ...initial.query })
  const [message, setMessage] = useState(initial.message)

  function updateView<K extends keyof GridView>(
    key: K,
    update: GridView[K] | ((current: GridView[K]) => GridView[K]),
  ) {
    setView((current) => ({
      ...current,
      [key]: functionalUpdate(update, current[key]),
    }))
  }

  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>People column layout</h1>
      <button type="button" onClick={() => {
        try {
          One.Storage.removeItem(layoutKey)
          setView((current) => ({ ...current, ...initial.defaults }))
          setMessage('Restored default column layout')
        } catch {
          setMessage('Could not reset column layout')
        }
      }}>Forget saved layout</button>
      <DataGrid
        label="People layout"
        options={{
          ...gridOptions,
          state: { ...gridOptions.state, ...view },
          onColumnOrderChange: (update) => updateView('columnOrder', update),
          onColumnVisibilityChange: (update) => updateView('columnVisibility', update),
          onColumnSizingChange: (update) => updateView('columnSizing', update),
          onColumnPinningChange: (update) => updateView('columnPinning', update),
          onGlobalFilterChange: (update) => updateView('globalFilter', update),
          onColumnFiltersChange: (update) => updateView('columnFilters', update),
          onSortingChange: (update) => updateView('sorting', update),
          onGroupingChange: (update) => updateView('grouping', (current) => typeof update === 'function' ? update(current ?? []) : update),
          onPaginationChange: (update) => updateView('pagination', update),
        }}
        columnSettings
        search={savedView}
        sortControls={savedView}
        renderColumnSettings={customWidth ? (table) => {
          const settings = getGridColumnSettings(table, 'name')
          return settings ? <WidthEditor settings={settings} /> : null
        } : undefined}
        resizeColumns
        reorderColumns
        renderFooter={(table, defaults) => (
          <>
            {defaults}
            {savedView && (
              <>
                <button type="button" onClick={() => {
                  try {
                    One.Storage.setItem(viewKey, JSON.stringify(captureGridView(table)))
                    setMessage('Saved grid view')
                  } catch {
                    setMessage('Could not save grid view')
                  }
                }}>Save grid view</button>
                <button type="button" onClick={() => {
                  try {
                    const saved = One.Storage.getItem(viewKey)
                    const restored = saved === null ? undefined : resolveGridView(table, JSON.parse(saved), {
                      globalFilter: (value) => value === undefined || typeof value === 'string',
                    })
                    if (restored) setView((current) => ({ ...current, ...restored }))
                    setMessage(restored ? 'Restored grid view' : 'Could not restore grid view')
                  } catch {
                    setMessage('Could not restore grid view')
                  }
                }}>Restore grid view</button>
              </>
            )}
            <button type="button" onClick={() => {
              try {
                One.Storage.setItem(layoutKey, JSON.stringify(captureGridColumnLayout(table)))
                setMessage('Saved column layout')
              } catch {
                setMessage('Could not save column layout')
              }
            }}>Save column layout</button>
          </>
        )}
      />
      {message && <p role="status" data-testid="column-layout-status">{message}</p>}
    </main>
  )
}
