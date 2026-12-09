import { Chart, type ChartHit } from 'onyxia/charts'
import { useState } from 'react'

const data = [{ x: 'Jan', y: 12 }, { x: 'Feb', y: -5 }, { x: 'Mar', y: 18 }]

export default function Charts() {
  const [hit, setHit] = useState<ChartHit | null>(null)

  return (
    <main style={{ padding: 16, paddingTop: 'calc(16px + env(safe-area-inset-top))' }}>
      <h1>Monthly balance</h1>
      <Chart type="bar" data={data} width={280} height={180} accessibilityLabel="Monthly balance by month" onPress={setHit} />
      <p role="status" data-testid="chart-selection">{hit ? `Selected ${hit.x}: ${hit.y}` : 'Select a bar'}</p>
    </main>
  )
}
