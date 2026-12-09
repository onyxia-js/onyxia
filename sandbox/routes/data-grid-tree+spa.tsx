import { One, useSearchParams } from 'one'
import { captureGridExpansion, DataGrid, expandGridRowAncestors, resolveGridExpansion, type DataGridHandle, type DataGridOptions } from 'onyxia/data-grid'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

interface Project {
  id: string
  name: string
  owner: string
  children?: Project[]
}

const projects: Project[] = [
  {
    id: 'launch',
    name: 'Launch',
    owner: 'Product',
    children: [
      {
        id: 'website',
        name: 'Website',
        owner: 'Engineering',
        children: [{ id: 'review', name: 'Accessibility review', owner: 'Design' }],
      },
      { id: 'announce', name: 'Announcement', owner: 'Marketing' },
    ],
  },
  { id: 'archive', name: 'Archive', owner: 'Operations' },
]
const columns: DataGridOptions<Project>['columns'] = [
  {
    accessorKey: 'name',
    header: 'Project',
    size: 300,
    cell: ({ row }) => <span data-testid={`project-${row.id}`}>{row.original.name}</span>,
  },
  { accessorKey: 'owner', header: 'Owner', size: 160 },
]
const getRowId = (project: Project) => project.id
const getSubRows = (project: Project) => project.children
const expansionKey = 'sandbox.projects-expansion'
const reviewCell = { rowId: 'review', columnId: 'name' }

export default function ProjectTree() {
  const params = useSearchParams()
  const rtl = params.has('rtl')
  const saveExpansion = params.has('save-expansion')
  const pageByBranch = params.has('page-by-branch')
  const serverPositions = params.has('server-tree-position')
  const [expansionMessage, setExpansionMessage] = useState('')
  const revealBranch = params.has('reveal-branch')
  const gridRef = useRef<DataGridHandle>(null)
  const pendingReveal = useRef(false)
  const [expanded, setExpanded] = useState<true | Record<string, boolean>>({})
  useLayoutEffect(() => {
    if (pendingReveal.current) {
      pendingReveal.current = false
      gridRef.current?.focusCell(reviewCell)
    }
  }, [expanded])
  const [attempt, setAttempt] = useState(0)
  const [archive, setArchive] = useState<
    { attempt: number; status: 'error' } | { status: 'ready'; children: Project[] }
  >()
  const archiveOpen = expanded === true || expanded.archive === true
  const archiveReady = archive?.status === 'ready'
  const archiveFailed = archive?.status === 'error' && archive.attempt === attempt

  useEffect(() => {
    if (!archiveOpen || archiveReady || archiveFailed) return

    // Model a request that fails once. Closing the branch cancels in-flight work.
    const timer = setTimeout(() => {
      setArchive(attempt === 0
        ? { attempt, status: 'error' }
        : { status: 'ready', children: [{ id: 'handoff', name: 'Release handoff', owner: 'Operations' }] })
    }, 400)
    return () => clearTimeout(timer)
  }, [archiveOpen, archiveReady, archiveFailed, attempt])

  const data = useMemo(() => archive?.status === 'ready'
    ? projects.map((project) => project.id === 'archive' ? { ...project, children: archive.children } : project)
    : projects, [archive])
  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Projects</h1>
      <DataGrid
        treeGrid
        pagination={pageByBranch}
        getTreeRowPosition={serverPositions ? (row) => {
          if (row.id === 'launch') return { index: 21, count: -1 }
          if (row.id === 'archive') return { index: 22, count: 20 }
        } : undefined}
        pageSizeOptions={pageByBranch ? [1] : undefined}
        gridRef={gridRef}
        direction={rtl ? 'rtl' : 'ltr'}
        label="Projects"
        getRowLabel={(row) => row.original.name}
        renderRowExpansion={(row, { expanded }, defaults) => (
          <>
            {defaults}
            {row.id === 'archive' && expanded && !archiveReady && (
              archiveFailed ? (
                <>
                  <span role="alert" data-testid="archive-load-error">Could not load archive</span>
                  <button type="button" onClick={() => setAttempt((current) => current + 1)}>Retry archive</button>
                </>
              ) : <span role="status" data-testid="archive-loading">Loading archive</span>
            )}
          </>
        )}
        renderToolbar={revealBranch || saveExpansion ? (table, defaults) => (
          <>
            {defaults}
            {revealBranch && <button type="button" onClick={() => {
              if (gridRef.current?.focusCell(reviewCell)) return
              pendingReveal.current = true
              if (!expandGridRowAncestors(table, reviewCell.rowId)) pendingReveal.current = false
            }}>Go to Accessibility review</button>}
            {saveExpansion && (
              <>
                <button type="button" onClick={() => {
                  try {
                    One.Storage.setItem(expansionKey, JSON.stringify(captureGridExpansion(table)))
                    setExpansionMessage('Saved open branches')
                  } catch {
                    setExpansionMessage('Could not save open branches')
                  }
                }}>Save open branches</button>
                <button type="button" onClick={() => {
                  try {
                    const saved = One.Storage.getItem(expansionKey)
                    const restored = saved === null ? undefined : resolveGridExpansion(table, JSON.parse(saved))
                    if (restored) setExpanded(restored)
                    setExpansionMessage(restored ? 'Restored open branches' : 'Could not restore open branches')
                  } catch {
                    setExpansionMessage('Could not restore open branches')
                  }
                }}>Restore open branches</button>
              </>
            )}
          </>
        ) : undefined}
        options={{
          data,
          columns,
          getRowId,
          getSubRows,
          getRowCanExpand: (row) => row.id === 'archive' || row.subRows.length > 0,
          autoResetExpanded: false,
          manualPagination: serverPositions,
          ...(pageByBranch && {
            paginateExpandedRows: false,
            initialState: { pagination: { pageIndex: 0, pageSize: 1 } },
          }),
          state: { expanded },
          onExpandedChange: setExpanded,
        }}
      />
      {expansionMessage && <p role="status">{expansionMessage}</p>}
    </main>
  )
}
