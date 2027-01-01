import { runAppCommand, useAppCommand } from 'onyxia/app-commands'
import { formatCubicBezier } from 'onyxia/controls'
import { createTweakStore, TweakProvider, useTweak, type TweakStore } from 'onyxia/tweaks'
import { useReducedMotion } from 'one'
import { useValue, Values } from 'one/values'
import { useState } from 'react'
import { DevtoolsBridge } from '../components/DevtoolsBridge'
import { InspectableCounter } from '../components/InspectableCounter'
import styles from './counter.module.css'

const stepId = 'demo.counter.step'
const emphasisId = 'demo.counter.emphasis'

function Counter({ tweaks, onIncrement }: { tweaks: TweakStore; onIncrement: () => void }) {
  const step = useTweak(1, { name: 'Step', input: { type: 'number', min: 1, max: 10 } }, stepId)

  const accent = useTweak('#3975e8', { name: 'Accent' }, 'demo.counter.accent')
  const emphasized = useTweak(false, { name: 'Emphasize count' }, emphasisId)
  const offset = useTweak(
    { x: 0, y: 0 },
    {
      name: 'Count offset',
      input: {
        type: 'xy',
        xAxis: { min: -20, max: 20, step: 1 },
        yAxis: { min: -12, max: 12, step: 1 },
      },
    },
    'demo.counter.offset',
  )

  const easing = useTweak(
    [0.25, 0.1, 0.25, 1],
    { name: 'Count easing', input: { type: 'easing' } },
    'demo.counter.easing',
  )

  const spring = useTweak(
    { stiffness: 170, damping: 18 },
    { name: 'Count spring', input: { type: 'spring' } },
    'demo.counter.spring',
  )

  const scale = useValue(1)
  const reducedMotion = useReducedMotion()
  const [count, setCount] = useState(0)

  useAppCommand({
    id: 'demo.increment',
    title: 'Increment',
    description: 'Increment the demo counter by the current step.',
    effects: { summary: 'Changes the count', appState: true },
    run() {
      setCount((previous) => previous + step)
      onIncrement()
      if (!reducedMotion) {
        scale.set(0.86)
        void scale.setSource(Values.spring(1, { ...spring, mass: 1 }))
      }
    },
  })

  return (
    <>
      <div className={styles.stage}>
        <div
          className={styles.count}
          motion={{ scale }}
          style={{
            color: accent,
            fontWeight: emphasized ? 700 : 400,
            position: 'relative',
            left: offset.x,
            top: offset.y,
            transitionProperty: 'left, top',
            transitionDuration: '450ms',
            transitionTimingFunction: formatCubicBezier(easing),
          }}
        >
          <InspectableCounter
            count={count}
            step={step}
            offset={offset}
            easing={easing}
            spring={spring}
          />
        </div>
      </div>
      <div className={styles.row}>
        <span>
          Step size <strong data-testid="step-size">{step}</strong>
        </span>
        {process.env.NODE_ENV !== 'production' && (
          <div className={styles.controls}>
            <button type="button" disabled={step === 2} onClick={() => tweaks.set(stepId, 2)}>
              Set step to 2
            </button>
            <button type="button" disabled={step === 1} onClick={() => tweaks.revert(stepId)}>
              Revert step
            </button>
          </div>
        )}
      </div>
      {process.env.NODE_ENV === 'production' ? (
        <p className={styles.hint} data-testid="live-tweaks-unavailable">
          Live tweaks are available in development builds.
        </p>
      ) : (
        <div className={styles.row}>
          <span>Emphasize count</span>
          <button
            type="button"
            aria-label="Emphasize count"
            aria-pressed={emphasized}
            onClick={() => (emphasized ? tweaks.revert(emphasisId) : tweaks.set(emphasisId, true))}
          >
            {emphasized ? 'On' : 'Off'}
          </button>
        </div>
      )}
    </>
  )
}

export default function DevtoolsApiExample() {
  const [tweaks] = useState(createTweakStore)
  const [mounted, setMounted] = useState(true)
  const [status, setStatus] = useState('')

  return (
    <main className={styles.page}>
      {process.env.NODE_ENV === 'development' && <DevtoolsBridge tweaks={tweaks} />}
      <section className={styles.panel} aria-label="DevTools Sandbox">
        <header className={styles.header}>
          <h1>DevTools Sandbox</h1>
          <span className={styles.build}>
            {process.env.NODE_ENV === 'production' ? 'Production' : 'Development'}
          </span>
        </header>
        <section className={styles.demo} aria-label="Counter">
          <div className={styles.row}>
            <h2>Counter</h2>
            <button
              type="button"
              onClick={() => {
                setStatus('')
                setMounted(!mounted)
              }}
            >
              {mounted ? 'Unmount counter' : 'Mount counter'}
            </button>
          </div>
          <TweakProvider store={tweaks}>
            {mounted ? (
              <Counter tweaks={tweaks} onIncrement={() => setStatus('succeeded')} />
            ) : (
              <div className={styles.stage}>
                <strong>Counter unmounted</strong>
                <span>Mount the counter to register Increment.</span>
              </div>
            )}
          </TweakProvider>
          <div className={styles.command}>
            <div className={styles.row}>
              <code>demo.increment</code>
              <span role="status" data-testid="api-status" data-status={status}>
                {status || 'Not run'}
              </span>
            </div>
            <button
              className={styles.run}
              type="button"
              onClick={async () => {
                const result = await runAppCommand('demo.increment')

                setStatus(result.status)
              }}
            >
              Run increment
            </button>
          </div>
        </section>
        {process.env.NODE_ENV !== 'production' && (
          <p className={styles.hint}>
            In DevTools, change Step in Tweaks or run Increment in Actions. Both use this counter.
          </p>
        )}
      </section>
    </main>
  )
}
