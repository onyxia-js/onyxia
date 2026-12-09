import { DataGrid, type DataGridOptions } from 'onyxia/data-grid'
import { useState } from 'react'

interface Project {
  id: string
  name: string
  owner: string
  children?: Project[]
}

const data: Project[] = [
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

export default function ProjectTree() {
  const [expanded, setExpanded] = useState<true | Record<string, boolean>>({})
  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>Projects</h1>
      <DataGrid
        treeGrid
        label="Projects"
        getRowLabel={(row) => row.original.name}
        options={{
          data,
          columns,
          getRowId,
          getSubRows,
          state: { expanded },
          onExpandedChange: setExpanded,
        }}
      />
    </main>
  )
}
