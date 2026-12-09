import { Chart, type SeriesHit } from 'onyxia/charts'
import { useState } from 'react'

const series = [
  { name: 'Budget', values: [{ x: 'Jan', y: 10 }, { x: 'Feb', y: -3 }] },
  { name: 'Actual', values: [{ x: 'Jan', y: 5 }, { x: 'Feb', y: -4 }] },
]

export default function ChartSeries() {
  const [stacked, setStacked] = useState(false)
  const [hit, setHit] = useState<SeriesHit | null>(null)

  return (
    <main style={{ padding: 16, paddingTop: 'calc(16px + env(safe-area-inset-top))' }}>
      <h1>Budget and actual balance</h1>
      <button type="button" onClick={() => setStacked(!stacked)}>{stacked ? 'Group bars' : 'Stack bars'}</button>
      <Chart
        type="bar"
        series={series}
        stacked={stacked}
        legend
        width={280}
        height={180}
        yAxis={{ format: (value) => `$${value}` }}
        accessibilityLabel="Budget and actual balance by month"
        onPress={setHit}
      />
      <p role="status">{hit ? `Selected ${series[hit.series].name}, ${hit.x}: ${hit.y}` : 'Select a bar'}</p>
    </main>
  )
}
