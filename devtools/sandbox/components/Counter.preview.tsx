import { useState, useEffect } from 'react'
import { useAppCommand } from 'onyxia/app-commands'
import { useTweak } from 'onyxia/tweaks'
import { recordDevtoolsStyle } from '@onyxia-js/devtools/bridge'
import styles from './Counter.preview.module.css'
import { preview, usePreview } from '@onyxia-js/devtools/preview'

function Counter({
  start,
  disabled,
  tone,
}: {
  start: number
  disabled: boolean
  tone: 'blue' | 'red'
}) {
  // Show the current class in Styles without requiring Panda in this sandbox.
  const className = recordDevtoolsStyle(
    styles.counter + ' ' + styles[tone],
    'Counter.preview.tsx',
    'styles.counter + styles.' + tone,
  )

  const [count, set] = useState(0)
  const step = useTweak(1, { name: 'Step', input: { type: 'number', min: 1, max: 10 } })
  const scope = usePreview()
  function increment() {
    set((n) => n + step)
    scope.log('Incremented by ' + step)
  }

  useEffect(
    () => (disabled ? undefined : scope.register('Increment', increment)),
    [scope, disabled, step],
  )

  return (
    <button className={className} disabled={disabled} onClick={increment}>
      Count {start + count}
    </button>
  )
}

const counter = preview(Counter, { tone: ['blue', 'red'] })

export const Primary = counter({ start: 0, disabled: false, tone: 'blue' })
export const Disabled = counter({ start: 10, disabled: true, tone: 'red' })
export function Interactive() {
  const [start, setStart] = useState(42)

  useAppCommand({
    id: 'counter.double-start',
    title: 'Double starting value',
    description: 'Double the initial count without clearing any clicks.',
    availability: {
      ready: () =>
        start === 0 ? { ready: false, reason: 'Set a nonzero starting value first.' } : true,
    },
    effects: { summary: 'Changes the count', appState: true },
    run() {
      setStart((current) => current * 2)
    },
  })

  useAppCommand({
    id: 'counter.set-start',
    title: 'Set starting value',
    input: { fields: { start: { type: 'integer', description: 'Initial count' } } },
    effects: { summary: 'Keeps clicks and changes the initial count.', appState: true },
    run(input) {
      setStart(Number(input.start))
    },
  })

  return <Counter start={start} disabled={false} tone="red" />
}
