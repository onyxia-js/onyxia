import { wordFilter } from '../ui/wordFilter.js'
import { PanelFilter } from '../ui/Editors.js'
import { useRef, useState } from 'react'
import { cx } from 'onyxia/cx'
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
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const { inspection, styles: calls = [], tweaks } = session.snapshot
  const picking = inspection?.picking
  const element = inspection?.element

  async function request(type: 'inspect.start' | 'inspect.cancel' | 'inspect.clear') {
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
    <div
      className={styles.tabGrid}
      onKeyDown={(event) => {
        if (
          !event.nativeEvent.isComposing &&
          event.key === 'Escape' &&
          !event.defaultPrevented &&
          picking &&
          !pending
        ) {
          event.preventDefault()
          void request('inspect.cancel')
        }
      }}
    >
      {inspection && (
        <PickerToolbar
          picking={inspection.picking}
          selected={Boolean(element)}
          pending={pending}
          togglePick={() => void request(picking ? 'inspect.cancel' : 'inspect.start')}
          clear={() => void request('inspect.clear')}
        />
      )}
      {(picking || error) && (
        <div className={styles.noticeCell}>
          {picking && (
            <p role="status" className={styles.status}>
              Select an element in the app.
            </p>
          )}
          {error && (
            <p role="status" className={styles.status}>
              {error}
            </p>
          )}
        </div>
      )}
      <div className={styles.bodyCell} data-choice-boundary="">
        {element ? (
          <ElementInspector
            key={element.id}
            picking={picking}
            element={element}
            tweaks={tweaks.filter(({ id }) => element.tweakIds.includes(id))}
            calls={calls}
            send={send}
          />
        ) : (
          <StyleCalls calls={calls} search={{ query, setQuery, picking }} />
        )}
      </div>
    </div>
  )
}

function PickerToolbar({
  picking,
  selected,
  pending,
  togglePick,
  clear,
}: {
  picking: boolean
  selected: boolean
  pending: boolean
  togglePick(): void
  clear(): void
}) {
  const picker = useRef<HTMLButtonElement>(null)

  return (
    <div className={cx(styles.toolbarCell, styles.toolbar, styles.editorToolbar)}>
      <button
        type="button"
        className={styles.button}
        ref={picker}
        aria-pressed={picking}
        aria-disabled={pending || undefined}
        onClick={pending ? undefined : togglePick}
      >
        <Icon name="pick" />
        {picking ? 'Cancel pick' : 'Pick element'}
      </button>
      {selected && (
        <button
          type="button"
          className={styles.button}
          aria-disabled={pending || undefined}
          onClick={() => {
            if (!pending) {
              // Clear disappears on success. Move now so a late reply never grabs focus.
              picker.current?.focus()
              clear()
            }
          }}
        >
          <Icon name="close" />
          <span>Clear selection</span>
        </button>
      )}
    </div>
  )
}

function ElementInspector({
  picking,
  element,
  tweaks,
  calls,
  send,
}: {
  picking?: boolean
  element: InspectedElement
  tweaks: LivePanelProps['session']['snapshot']['tweaks']
  calls: readonly StyleCall[]
  send: LivePanelProps['send']
}) {
  const edit = useTweakCommands(send, tweaks)
  const [query, setQuery] = useState('')
  const filter = query.trim()
  const matches = wordFilter(filter)
  const computed = Object.entries(element.styles).filter(([key, value]) => matches(key, value))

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
          tweaks.length > 0 && (
            <>
              <LiveTweaks
                entries={tweaks}
                query=""
                pending={edit.pending}
                submit={edit.submit}
                scoped
              />
              {edit.feedback && (
                <p role="status" className={styles.status}>
                  {edit.feedback}
                </p>
              )}
            </>
          )
        }
        props={element.props}
        styles={
          <>
            {sources.length > 0 && <StyleCalls calls={sources} />}
            <PanelFilter
              clearOnEscape={!picking}
              label="Filter computed styles"
              query={query}
              setQuery={setQuery}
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
                {filter ? 'No computed styles match your filter.' : 'No computed styles available.'}
              </p>
            )}
          </>
        }
      />
    </div>
  )
}
