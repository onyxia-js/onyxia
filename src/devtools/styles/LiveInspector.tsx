import { useState } from 'react'
import { cx } from '../../cx/index.js'
import type { InspectedElement } from '../protocol.js'
import type { StyleCall } from '../style-calls.js'
import type { DevtoolsTabProps } from '../ui/contributions.js'
import styles from '../ui/devtools.module.css'
import { Icon } from '../ui/Icon.js'
import { LiveTweaks, useTweakCommands } from '../workspace/LiveTweaks.js'
import { InspectorSections } from './InspectorSections.js'
import { StyleCalls } from './StyleCalls.js'

type LivePanelProps = Extract<DevtoolsTabProps, { mode: 'live' }>

export function LiveInspector({ session, send }: LivePanelProps) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { inspection, styles: calls = [], tweaks } = session.snapshot
  const picking = inspection?.picking
  const element = inspection?.element

  async function request(
    type: 'inspect.start' | 'inspect.cancel' | 'inspect.clear',
  ) {
    setPending(true)
    setError('')
    try {
      const outcome = await send({ type })

      if (!outcome.ok) {
        setError(outcome.message)
      }
    } catch {
      setError('Could not reach the element picker.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      {inspection && (
        <div className={cx(styles.toolbar, styles.editorToolbar)}>
          <button
            type="button"
            className={styles.button}
            aria-pressed={picking}
            disabled={pending}
            onClick={() =>
              void request(picking ? 'inspect.cancel' : 'inspect.start')
            }
          >
            <Icon name="pick" />
            {picking ? 'Cancel pick' : 'Pick element'}
          </button>
          {element && (
            <button
              type="button"
              className={styles.button}
              disabled={pending}
              onClick={() => void request('inspect.clear')}
            >
              Clear selection
            </button>
          )}
        </div>
      )}
      {picking && (
        <p role="status" className={styles.status}>
          Click an element in the connected app. Press Escape to cancel.
        </p>
      )}
      {error && (
        <p role="status" className={styles.status}>
          {error}
        </p>
      )}
      <div className={cx(styles.scroll, styles.liveScroll)}>
        {element ? (
          <ElementInspector
            key={element.id}
            element={element}
            tweaks={tweaks.filter(({ id }) => element.tweakIds.includes(id))}
            calls={calls}
            send={send}
          />
        ) : (
          <StyleCalls calls={calls} />
        )}
      </div>
    </>
  )
}

function ElementInspector({
  element,
  tweaks,
  calls,
  send,
}: {
  element: InspectedElement
  tweaks: LivePanelProps['session']['snapshot']['tweaks']
  calls: readonly StyleCall[]
  send: LivePanelProps['send']
}) {
  const edit = useTweakCommands(send)
  const [query, setQuery] = useState('')
  const filter = query.trim().toLowerCase()
  const computed = Object.entries(element.styles).filter(
    ([key, value]) =>
      key.includes(filter) || value.toLowerCase().includes(filter),
  )

  const classes = new Set(element.classes)
  const sources = calls.filter(({ className }) => {
    const tokens = className.trim().split(/\s+/)

    return className.trim() && tokens.every((token) => classes.has(token))
  })

  return (
    <div className={styles.editorContent}>
      <div className={cx(styles.element, styles.elementSummary)}>
        <strong>{element.name}</strong>
        <code>{element.selector}</code>
      </div>
      <InspectorSections
        tweaks={
          <>
            <LiveTweaks
              entries={tweaks}
              query=""
              pending={edit.pending}
              submit={edit.submit}
              empty="No tweaks registered."
              scoped
            />
            {edit.feedback && (
              <p role="status" className={styles.status}>
                {edit.feedback}
              </p>
            )}
          </>
        }
        props={element.props}
        styles={
          <>
            {sources.length > 0 && <StyleCalls calls={sources} embedded />}
            <input
              className={cx(styles.input, styles.styleFilter)}
              aria-label="Filter computed styles"
              placeholder="Filter computed styles"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {computed.length ? (
              <dl className={styles.inspectFields}>
                {computed.map(([name, value]) => (
                  <div className={styles.inspectValue} key={name}>
                    <dt>{name}</dt>
                    <dd>
                      <code>{value}</code>
                    </dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className={styles.empty}>
                {filter
                  ? 'No computed styles match your filter.'
                  : 'No computed styles available.'}
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
