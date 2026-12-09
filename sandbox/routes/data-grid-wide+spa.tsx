import { DataGrid, type DataGridHandle, type DataGridOptions } from 'onyxia/data-grid'
import { useRef, useState } from 'react'
import { people, type Person } from '../components/grid-people'

function MetricPreview({ getValue }: { getValue: () => unknown }) {
  const value = getValue()
  const [flagged, setFlagged] = useState(false)

  return [
    <span key="value">Review </span>,
    <button
      key="flag"
      type="button"
      aria-label={`${flagged ? 'Unflag' : 'Flag'} ${String(value)}`}
      onClick={() => setFlagged(!flagged)}
    >
      {flagged ? 'Unflag' : 'Flag'}
    </button>,
  ]
}

const columns: DataGridOptions<Person>['columns'] = [
  { accessorKey: 'name', header: 'Name', size: 140 },
  ...Array.from({ length: 100 }, (_, i) => ({
    id: `metric-${i + 1}`,
    header: i === 98 ? () => [<span key="title">Metric 99</span>] : `Metric ${i + 1}`,
    ...(i === 98 && { cell: MetricPreview }),
    accessorFn: (row: Person) => `${row.id} / metric ${i + 1}`,
    size: 120,
  })),
]
const options: DataGridOptions<Person> = {
  data: people.slice(0, 60),
  columns,
  getRowId: (row) => row.id,
  initialState: { columnPinning: { start: ['name'], end: [] } },
}

export default function WideGridExample() {
  const grid = useRef<DataGridHandle>(null)
  const [rtl, setRtl] = useState(false)
  return (
    <main style={{ padding: 12, paddingTop: 'calc(12px + env(safe-area-inset-top))' }}>
      <h1>People metrics</h1>
      <button type="button" onClick={() => grid.current?.scrollToColumn('metric-100', { animated: false })}>
        Jump to Metric 100
      </button>
      <button type="button" onClick={() => grid.current?.focusCell({ rowId: '60', columnId: 'metric-99' })}>
        Focus Person 0060 Metric 99
      </button>
      <button type="button" aria-pressed={rtl} onClick={() => setRtl(!rtl)}>Right-to-left metrics</button>
      <DataGrid
        direction={rtl ? "rtl" : "ltr"}
        gridRef={grid}
        options={options}
        label="People metrics"
        height={300}
        rowHeight={32}
        keyboardNavigation
        columnOverscan={1}
        styles={{
          headerCell: { backgroundColor: 'light-dark(#e9eef5, #293241)' },
          cell: { paddingInline: 10 },
          row: (row) => ({
            backgroundColor:
              row.index % 2 ? 'light-dark(#f3f6fb, #222831)' : undefined,
          }),
        }}
      />
    </main>
  )
}
