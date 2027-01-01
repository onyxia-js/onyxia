import { createWebDevtoolsInspector, useDevtoolsElement } from '@onyxia-js/devtools/bridge/web'
import type { Inspection } from '@onyxia-js/devtools/protocol'
import { WorkspaceInputs } from './WorkspaceInputs.web'
import { useEffect, useState } from 'react'

export function BrowserPick({ onPick }: { onPick(inspection: Inspection): void }) {
  const [picker] = useState(createWebDevtoolsInspector)
  const [count, setCount] = useState(0)
  const ref = useDevtoolsElement({ name: 'PickTarget', props: { count } })

  useEffect(() => () => picker.clear(), [picker])

  return (
    <div>
      {new URLSearchParams(window.location.search).has('inputs') && <WorkspaceInputs />}
      <button type="button" onClick={() => picker.start(() => onPick(picker.read()))}>
        Start browser pick
      </button>
      <button ref={ref} type="button" id="target" onClick={() => setCount(count + 1)}>
        Clicked {count}
      </button>
    </div>
  )
}
