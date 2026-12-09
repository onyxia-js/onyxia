import styles from '../ui/devtools.module.css'
import { Menu } from 'one/ui'
import { useState } from 'react'
import type { ActionInfo } from '../../actions/index.js'
import { isRecord, type Outcome } from '../protocol.js'
import type { DevtoolsTabProps } from '../ui/contributions.js'
import { Icon } from '../ui/Icon.js'

export function LiveActions({
  session,
  send,
}: Extract<DevtoolsTabProps, { mode: 'live' }>) {
  const [open, setOpen] = useState<string>()
  const [running, setRunning] = useState<string>()
  const [outcomes, setOutcomes] = useState(() => new Map<string, Outcome>())
  const [showResult, setShowResult] = useState<string>()
  const [input, setInput] = useState('{}')
  const [error, setError] = useState(false)
  const actions = session.snapshot.actions
  const action = actions.find(({ id }) => id === open)
  const results = actions.filter(
    (item) => !hasFields(item) && outcomes.has(item.id),
  )

  const result = showResult ? outcomes.get(showResult) : undefined
  const busy = running !== undefined

  async function run(id: string, args: Record<string, unknown>) {
    setRunning(id)
    try {
      const outcome = await send({ type: 'action.run', id, input: args })

      setOutcomes((current) => new Map(current).set(id, outcome))
    } finally {
      setRunning(undefined)
    }
  }

  function launch(item: ActionInfo) {
    if (hasFields(item)) {
      setInput('{}')
      setError(false)
      setOpen(item.id)
    } else {
      void run(item.id, {})
    }
  }

  function submitAction() {
    if (!action?.availability.ready || busy) {
      return
    }

    try {
      const value: unknown = JSON.parse(input)

      if (isRecord(value)) {
        setError(false)
        void run(action.id, value)
        return
      }
    } catch {}

    setError(true)
  }

  return (
    <>
      <div className={`${styles['dt-scroll']} ${styles['dt-live-scroll']}`}>
        {action ? (
          <ActionEditor
            key={action.id}
            action={action}
            outcome={outcomes.get(action.id)}
            setInput={setInput}
            input={input}
            error={error}
            back={() => setOpen(undefined)}
            pending={busy}
          />
        ) : (
          <div
            className={`${styles['dt-content']} ${styles['dt-action-list']}`}
          >
            <ActionList
              actions={actions}
              pending={busy}
              running={running}
              outcomes={outcomes}
              launch={launch}
            />
            {result && <LiveOutcome key={showResult} outcome={result} />}
          </div>
        )}
      </div>
      {action ? (
        <footer className={styles['dt-action-footer']}>
          <button
            type="button"
            className={`${styles['dt-button']} ${styles['dt-primary']}`}
            aria-label={`Run ${action.title}`}
            disabled={busy || !action.availability.ready}
            onClick={submitAction}
          >
            <Icon name="play" /> Run action
          </button>
        </footer>
      ) : (
        results.length > 0 && (
          <footer className={styles['dt-action-footer']}>
            <Menu.Root>
              <Menu.Trigger className={styles['dt-button']}>
                Results <Icon name="down" />
              </Menu.Trigger>
              <Menu.Popup className={styles['dt-menu']} side="top" align="end">
                {results.map(({ id, title }) => (
                  <Menu.Item
                    key={id}
                    className={styles['dt-menu-item']}
                    onClick={() => setShowResult(id)}
                  >
                    {title}
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Root>
          </footer>
        )
      )}
    </>
  )
}

function hasFields(action: ActionInfo) {
  return (
    isRecord(action.input?.fields) &&
    Object.keys(action.input.fields).length > 0
  )
}

function ActionList({
  actions,
  pending,
  running,
  outcomes,
  launch,
}: {
  actions: ActionInfo[]
  pending: boolean
  running?: string
  outcomes: ReadonlyMap<string, Outcome>
  launch(action: ActionInfo): void
}) {
  const groups = Map.groupBy(
    actions,
    ({ group }) => (typeof group === 'string' && group.trim()) || 'General',
  )

  return (
    <>
      {Array.from(groups).map(([group, items]) => (
        <section key={group}>
          <h2 className={styles['dt-action-group-title']}>{group}</h2>
          {items.map((item) => {
            const config = hasFields(item)
            const outcome = outcomes.get(item.id)
            const status = !item.availability.ready
              ? (item.availability.reason ?? 'Action unavailable')
              : running === item.id
                ? 'Running'
                : outcome
                  ? outcome.ok
                    ? 'Succeeded'
                    : 'Failed'
                  : config
                    ? 'Configure'
                    : 'Run'

            return (
              <button
                key={item.id}
                type="button"
                className={styles['dt-action-row']}
                aria-label={`${config ? 'Configure' : 'Run'} ${item.title}, ${status}`}
                disabled={!item.availability.ready || pending}
                onClick={() => launch(item)}
              >
                <span>{item.title}</span>
                <span className={styles['dt-meta']}>{status}</span>
              </button>
            )
          })}
        </section>
      ))}
      {actions.length === 0 && (
        <p className={styles['dt-empty']}>No registered actions.</p>
      )}
    </>
  )
}

function LiveOutcome({ outcome }: { outcome: Outcome }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <section className={styles['dt-outcome']}>
      <div className={styles['dt-inline']}>
        <strong
          className={`${styles['dt-outcome-status']} ${styles['dt-fill']} ${outcome.ok ? styles['dt-success'] : styles['dt-error']}`}
          role="status"
        >
          {outcome.ok ? 'Succeeded' : 'Failed'}
        </strong>
        {outcome.ok && outcome.result && (
          <button
            className={styles['dt-button']}
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Hide details' : 'Details'}
          </button>
        )}
      </div>
      {!outcome.ok && <p className={styles['dt-error']}>{outcome.message}</p>}
      {expanded && outcome.ok && outcome.result && (
        <pre>{JSON.stringify(outcome.result, null, 2)}</pre>
      )}
    </section>
  )
}

function ActionEditor({
  action,
  outcome,
  error,
  pending,
  back,
  input,
  setInput,
}: {
  action: ActionInfo
  outcome?: Outcome
  error: boolean
  pending: boolean
  back(): void
  input: string
  setInput(input: string): void
}) {
  return (
    <form
      className={`${styles['dt-content']} ${styles['dt-form']}`}
      aria-label={action.title}
      onSubmit={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          back()
        }
      }}
    >
      <button type="button" className={styles['dt-button']} onClick={back}>
        <Icon name="left" /> Back to actions{' '}
        <kbd className={styles['dt-meta']}>Esc</kbd>
      </button>
      <h2>{action.title}</h2>
      <p className={styles['dt-meta']}>{action.description}</p>
      <p className={styles['dt-meta']}>{action.effects.summary}</p>
      <label className={styles['dt-field']}>
        Arguments (JSON)
        <textarea
          className={styles['dt-input']}
          aria-label={`${action.title} arguments (JSON)`}
          disabled={pending || !action.availability.ready}
          value={input}
          onInput={(event) => setInput(event.currentTarget.value)}
        />
      </label>
      {!action.availability.ready && (
        <p>{action.availability.reason ?? 'Action unavailable.'}</p>
      )}
      {error && (
        <p className={styles['dt-error']} role="alert">
          Enter a JSON object.
        </p>
      )}
      {outcome && <LiveOutcome outcome={outcome} />}
    </form>
  )
}
