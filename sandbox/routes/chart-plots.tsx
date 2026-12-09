import { Chart, type ChartX, type SeriesHit } from 'onyxia/charts'
import { useState } from 'react'

const kinds = ['line', 'area', 'scatter', 'pie'] as const
const values = [
  { x: 1, y: 8 },
  { x: 2, y: 12 },
  { x: 3, y: 5 },
]
const series = [{ name: 'Visits', values }]

export default function ChartPlots() {
  const [type, setType] = useState<(typeof kinds)[number]>('line')
  const [hit, setHit] = useState<SeriesHit<ChartX> | null>(null)
  return (
    <main style={{ padding: 16, paddingTop: 'calc(16px + env(safe-area-inset-top))' }}>
      <h1>Visits by day</h1>
      <nav aria-label="Chart kind" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {kinds.map((kind) => (
          <button key={kind} type="button" aria-pressed={type === kind} onClick={() => {
            setType(kind)
            setHit(null)
          }}>{kind}</button>
        ))}
      </nav>
      <div data-testid="chart-plot-frame">
        <Chart
          type={type}
          series={series}
          width={280}
          height={180}
          innerRadiusRatio={0.45}
          accessibilityLabel="Visits by day"
          selected={hit}
          onPress={setHit}
        />
      </div>
      <p role="status">{hit ? `Selected day ${hit.x}: ${hit.y}` : 'Select a value'}</p>
    </main>
  )
}
