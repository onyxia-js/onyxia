import { Chart, type ChartHit } from 'onyxia/charts'
import { useState } from 'react'

const data = [{ x: 'Jan', y: 12 }, { x: 'Feb', y: 18 }, { x: 'Mar', y: 8 }]

export default function ChartInteraction() {
  const [compact, setCompact] = useState(false)
  const [selection, setSelection] = useState<ChartHit | null>(null)
  const [scrub, setScrub] = useState('Idle')
  const [last, setLast] = useState('None')

  function handleScrub(hit: ChartHit | null) {
    setScrub(hit?.x ?? 'Idle')
    if (hit) setLast(hit.x)
  }

  return (
    <main style={{ padding: 16, paddingTop: 'calc(16px + env(safe-area-inset-top))' }}>
      <h1>Monthly volume</h1>
      <button type="button" onClick={() => setCompact(!compact)}>{compact ? 'Widen chart' : 'Narrow chart'}</button>
      <div style={{ width: compact ? 220 : 300, maxWidth: '100%' }}>
        <Chart
          id="monthly-volume"
          type="bar"
          data={data}
          height={160}
          accessibilityLabel="Monthly volume chart"
          tooltip
          crosshair
          onScrub={handleScrub}
          selected={selection}
          onPress={setSelection}
        />
      </div>
      <p role="status">{`Scrub ${scrub}, last ${last}, selected ${selection?.x ?? 'None'}`}</p>
    </main>
  )
}
