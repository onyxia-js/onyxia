import { Slider, useProgressEditor } from 'onyxia/controls'
import { useSnapshot } from 'onyxia/valtio'
import { useEffect, useState } from 'react'

export default function SliderPreview() {
  const playback = useProgressEditor({ label: 'Timeline', defaultValue: 0.2, duration: 10 })
  const { playing, value } = useSnapshot(playback.state$)
  const [preview, setPreview] = useState<number | null>(null)
  const [visible, setVisible] = useState(false)
  const [commit, setCommit] = useState<number>()
  const [vertical, setVertical] = useState<number | null>(null)
  const hovering = preview !== null

  useEffect(() => {
    if (!hovering) {
      setVisible(false)
      return
    }
    const timer = setTimeout(() => setVisible(true), 100)
    return () => clearTimeout(timer)
  }, [hovering])

  return (
    <main style={{ width: 418 }}>
      <button onClick={playing ? playback.pause : playback.play}>{playing ? 'Pause' : 'Play'}</button>
      <Slider
        label="Timeline"
        showValue
        value={value}
        max={1}
        step={0.01}
        onValueChange={playback.seek}
        onValueCommit={setCommit}
        onTrackPreview={setPreview}
        classNames={{ track: 'timelineTrack' }}
      />
      <output data-testid="position">{preview}</output>
      <output data-testid="preview">{visible && preview}</output>
      <output data-testid="commit">{commit}</output>
      <Slider
        label="Vertical"
        orientation="vertical"
        showValue
        onTrackPreview={setVertical}
        classNames={{ track: 'verticalTrack' }}
      />
      <output data-testid="vertical">{vertical}</output>
    </main>
  )
}
