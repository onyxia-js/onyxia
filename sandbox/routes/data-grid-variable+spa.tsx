import { DataGrid, type DataGridHandle, type DataGridOptions } from 'onyxia/data-grid'
import { useRef, useState } from 'react'
import { people, type Person } from '../components/grid-people'

const data = people.slice(0, 120)
const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 170 },
  { accessorKey: 'team', header: 'Team', size: 145 },
]
const options = { data, columns, getRowId: (person: Person) => person.id }

export default function VariableGridExample() {
  const ref = useRef<DataGridHandle>(null)
  const [opened, setOpened] = useState<string>()
  const [details, setDetails] = useState<ReadonlySet<string>>(() => new Set())
  const [firstVisible, setFirstVisible] = useState<number>()
  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>People with variable row heights</h1>
      <button type="button" onClick={() => ref.current?.scrollToRow('120', { animated: false })}>
        Jump to end of people
      </button>
      <button type="button" onClick={() => ref.current?.scrollToRow('1', { animated: false, viewPosition: 0 })}>
        Jump to start of people
      </button>
      <DataGrid
        gridRef={ref}
        label="People with variable row heights"
        options={options}
        selection
        keyboardNavigation
        onRowActivate={(row) => setOpened(row.original.name)}
        height={280}
        rowMeasurement="exact"
        rowOverscan={1}
        onBodyRangeChange={({ first }) => setFirstVisible(first)}
        getRowLabel={(row) => row.original.name}
        renderCell={(cell, defaults) => {
          if (cell.column.id !== 'name') return defaults
          const person = cell.row.original
          const expanded = details.has(person.id)
          const panelId = `person-details-${person.id}`

          return (
            <div style={{ minHeight: person.points % 3 === 0 ? 96 : 24 }}>
              {defaults}{' '}
              <button
                type="button"
                aria-label={`Details for ${person.name}`}
                aria-expanded={expanded}
                aria-controls={expanded ? panelId : undefined}
                onClick={() => setDetails((current) => {
                  const next = new Set(current)
                  if (next.has(person.id)) next.delete(person.id)
                  else next.add(person.id)
                  return next
                })}
              >Details</button>
              {expanded && (
                <div id={panelId} role="region" aria-label={`Details for ${person.name}`}>
                  <p>Member ID {person.id}</p>
                  <p>{person.points} activity points</p>
                </div>
              )}
            </div>
          )
        }}
      />
      <p role="status" data-testid="variable-grid-visible-range">First visible body row {firstVisible === undefined ? 'unavailable' : firstVisible + 1}</p>
      {opened && <p role="status">Opened {opened}</p>}
    </main>
  )
}
