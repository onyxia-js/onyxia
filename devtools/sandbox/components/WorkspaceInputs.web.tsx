import { useState } from 'react'

// one/test's Chromium driver exposes tap and fill. Forward the other inputs to the
// focused control in the sandbox, leaving shortcut handling to the real panel.
export function WorkspaceInputs() {
  const [focus, setFocus] = useState('')
  const [metrics, setMetrics] = useState('')

  if (!new URLSearchParams(window.location.search).has('inputs')) {
    return null
  }

  function key(key: string, modifier?: 'ctrl' | 'meta') {
    const target = document.activeElement
    const options = {
      key,
      ctrlKey: modifier === 'ctrl',
      metaKey: modifier === 'meta',
      bubbles: true,
    }

    target?.dispatchEvent(new KeyboardEvent('keydown', { ...options, cancelable: true }))
    target?.dispatchEvent(new KeyboardEvent('keyup', options))
    setFocus(document.activeElement?.getAttribute('aria-label') ?? '')
  }

  function lastRecord(type: 'click' | 'dblclick') {
    const rows = document.querySelectorAll('[aria-label="Log viewer"] button[aria-pressed]')

    rows[rows.length - 1]?.dispatchEvent(
      new MouseEvent(type, { bubbles: true, shiftKey: type === 'click' }),
    )
  }

  // The Chromium driver exposes text and roles but no computed styles.
  function measurePanel() {
    const fields = document.querySelectorAll(
      '[role="tabpanel"] input:not([type="range"], [type="checkbox"]), [role="tabpanel"] select',
    )

    const sizes = new Set<string>()

    for (const field of fields) {
      const { height } = field.getBoundingClientRect()

      if (height) {
        sizes.add(`${field.localName} ${height}/${getComputedStyle(field).fontSize}`)
      }
    }

    const tab = document.querySelector('[role="tab"][aria-selected="true"]')

    if (tab) {
      const style = getComputedStyle(tab)

      sizes.add(`tab ${style.borderWidth} ${getComputedStyle(tab, '::before').content}`)
    }

    setMetrics([...sizes].sort().join(', '))
  }

  function selectLast() {
    const select = document.querySelector('select')

    if (select) {
      select.selectedIndex = select.options.length - 1
      select.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }

  return (
    <div onMouseDown={(event) => event.preventDefault()}>
      {['Enter', 'Escape', 'ArrowDown', 'End', 'Home'].map((name) => (
        <button key={name} onClick={() => key(name)}>
          {name}
        </button>
      ))}
      {['a', 'c', 'f'].map((name) => (
        <button key={name} onClick={() => key(name, 'ctrl')}>
          Ctrl+{name}
        </button>
      ))}
      <button onClick={() => key('f', 'meta')}>Cmd+f</button>
      <button onClick={measurePanel}>Measure panel</button>
      <button onClick={selectLast}>Select last option</button>
      <button onClick={() => lastRecord('click')}>Extend selection</button>
      <button onClick={() => lastRecord('dblclick')}>Show context</button>
      <output data-testid="focus">{focus}</output>
      <output data-testid="panel-metrics">{metrics}</output>
    </div>
  )
}
