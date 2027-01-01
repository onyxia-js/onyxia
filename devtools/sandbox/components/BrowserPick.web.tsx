import { createWebDevtoolsInspector, useDevtoolsElement } from '@onyxia-js/devtools/bridge/web'
import type { Inspection } from '@onyxia-js/devtools/protocol'
import { useEffect, useState } from 'react'

export function BrowserPick({ onPick }: { onPick(inspection: Inspection): void }) {
  const [picker] = useState(createWebDevtoolsInspector)
  const [count, setCount] = useState(0)
  const ref = useDevtoolsElement({ name: 'PickTarget', props: { count } })

  useEffect(() => () => picker.clear(), [picker])

  return (
    <div>
      <button type="button" onClick={() => picker.start(() => onPick(picker.read()))}>
        Start browser pick
      </button>
      <button ref={ref} type="button" id="target" onClick={() => setCount(count + 1)}>
        Clicked {count}
      </button>
      {new URLSearchParams(window.location.search).has('inputs') && <PickerInputs />}
    </div>
  )
}

// A click would select the event control itself while picking. Use one/test's
// fill() to send the browser events the web driver cannot issue directly.
function PickerInputs() {
  const longId = 'activity-navigation-current-project-button'
  const [badge, setBadge] = useState('')

  function dispatch(value: string) {
    if (value === 'Escape') {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: value, cancelable: true }))
    } else if (value === 'leave') {
      document.documentElement.dispatchEvent(new PointerEvent('pointerleave'))
    } else {
      document
        .getElementById(value === 'long' ? longId : 'target')
        ?.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))
    }

    const label = document.documentElement.querySelector<HTMLElement>(
      ':scope > [aria-hidden="true"] > span',
    )

    if (!label?.getClientRects().length) {
      setBadge('Hidden')
      return
    }

    const { left, right } = label.getBoundingClientRect()
    const clipped = left < 0 || right > window.innerWidth || label.scrollWidth > label.clientWidth

    setBadge(clipped ? 'Clipped' : label.innerText.replace(/\s+/g, ' '))
  }

  return (
    <div>
      <button id={longId} type="button" style={{ display: 'block', margin: '0 auto' }}>
        Activity
      </button>
      <input aria-label="Picker event" onChange={(event) => dispatch(event.currentTarget.value)} />
      <output style={{ display: 'block', minHeight: 32 }} data-testid="picker-badge">
        {badge}
      </output>
    </div>
  )
}
