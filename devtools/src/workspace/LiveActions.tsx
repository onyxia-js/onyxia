import { ActionArguments } from './ActionArguments.js'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Menu } from '../ui/menu.js'
import { useEffect, useRef, useState } from 'react'
import type { AppCommandInfo } from 'onyxia/app-commands'
import {
  type ArgumentsDraft,
  type FieldIssue,
  actionFields,
  initialArguments,
  parseArguments,
} from './action-input.js'

import type { Outcome } from '../protocol.js'
import type { DevtoolsTabProps } from '../ui/contributions.js'
import { Icon } from '../ui/Icon.js'

export function LiveActions({ session, send }: Extract<DevtoolsTabProps, { mode: 'live' }>) {
  const [open, setOpen] = useState<string>()
  const [runs, setRuns] = useState<{
    pending?: { id: string }
    outcomes: Map<string, Outcome>
    drafts: Map<string, ArgumentsDraft>
    showResult?: string
  }>(() => ({ outcomes: new Map(), drafts: new Map() }))

  const { pending, outcomes, drafts, showResult } = runs
  const running = pending?.id
  const [input, setInput] = useState<ArgumentsDraft>({})
  const [error, setError] = useState<FieldIssue>()
  const actions = session.snapshot.actions
  const action = actions.find(({ id }) => id === open)
  const results = actions.filter((item) => outcomes.has(item.id))

  const result = results.find((item) => item.id === showResult)
  const busy = running !== undefined

  function closeEditor() {
    setOpen(undefined)
    setInput({})
    setError(undefined)
  }

  // A route can unregister an action and later mount a new handler under the same ID.
  if (open !== undefined && !action) {
    closeEditor()
  }

  const removedPending = pending && !actions.some(({ id }) => id === pending.id)

  const remaining = actions.filter((item) => drafts.has(item.id))

  if (removedPending || results.length !== outcomes.size || remaining.length !== drafts.size) {
    setRuns({
      pending: removedPending ? undefined : pending,
      drafts: new Map(remaining.map(({ id }) => [id, drafts.get(id)!])),
      outcomes: new Map(results.map(({ id }) => [id, outcomes.get(id)!])),
      showResult: result?.id,
    })
  }

  function setShowResult(id: string | undefined) {
    setRuns((current) => ({ ...current, showResult: id }))
  }

  async function run(id: string, args: Record<string, unknown>) {
    const request = { id }

    setRuns((current) => ({ ...current, pending: request, showResult: undefined }))

    let outcome: Outcome

    try {
      outcome = await send({ type: 'action.run', id, input: args })
    } catch {
      outcome = { ok: false, message: 'Could not run the action.' }
    }

    // Unregistering detaches the old invocation. A replacement may already have run.
    setRuns((current) => {
      if (current.pending !== request) {
        return current
      }

      const drafts = new Map(current.drafts)

      if (outcome.ok) {
        drafts.delete(id)
      }

      return { drafts, outcomes: new Map(current.outcomes).set(id, outcome), showResult: id }
    })
  }

  function launch(item: AppCommandInfo) {
    if (hasFields(item)) {
      setShowResult(undefined)
      setInput(drafts.get(item.id) ?? initialArguments(item))
      setError(undefined)
      setOpen(item.id)
    } else {
      void run(item.id, {})
    }
  }

  function edit(item: AppCommandInfo, value?: ArgumentsDraft) {
    setRuns((current) => {
      const drafts = new Map(current.drafts)

      if (value) {
        drafts.set(item.id, value)
      } else {
        drafts.delete(item.id)
      }

      return { ...current, drafts, showResult: undefined }
    })

    setInput(value ?? initialArguments(item))
    setError(undefined)
  }

  function submitAction() {
    if (!action?.availability.ready || busy) {
      return
    }

    const parsed = parseArguments(action, input)

    setError(parsed.error)
    if (parsed.value) {
      void run(action.id, parsed.value)
    }
  }

  return (
    <div className={styles.tabGrid}>
      <div className={styles.bodyCell}>
        {action ? (
          <ActionEditor
            key={action.id}
            action={action}
            outcome={showResult === action.id ? outcomes.get(action.id) : undefined}
            setInput={(value) => edit(action, value)}
            input={input}
            error={error}
            back={closeEditor}
            pending={busy}
          />
        ) : (
          <div className={cx(styles.content, styles.actionList)}>
            {result && (
              <LiveOutcome
                key={result.id}
                title={result.title}
                outcome={outcomes.get(result.id)!}
                dismiss={() => setShowResult(undefined)}
              />
            )}
            <ActionList
              actions={actions}
              pending={busy}
              running={running}
              outcomes={outcomes}
              drafts={drafts}
              launch={launch}
            />
          </div>
        )}
      </div>
      {action ? (
        <footer className={cx(styles.footerCell, styles.actionFooter)}>
          {!busy && drafts.has(action.id) && (
            <button type="button" className={styles.button} onClick={() => edit(action)}>
              Discard draft
            </button>
          )}
          {busy && <span role="status">Running {action.title}…</span>}
          <button
            type="button"
            className={cx(styles.button, styles.primary)}
            aria-label={`Run ${action.title}`}
            disabled={busy || !action.availability.ready}
            onClick={submitAction}
          >
            <Icon name="play" /> Run action
          </button>
        </footer>
      ) : (
        results.length > 0 && (
          <footer className={cx(styles.footerCell, styles.actionFooter)}>
            <Menu
              label="Results"
              above
              actions={results.map(({ id, title }) => ({
                label: title,
                run: () => setShowResult(id),
              }))}
            >
              Results <Icon name="down" />
            </Menu>
          </footer>
        )
      )}
    </div>
  )
}

function hasFields(action: AppCommandInfo) {
  return actionFields(action).length > 0
}

function ActionList({
  actions,
  pending,
  running,
  outcomes,
  drafts,
  launch,
}: {
  actions: AppCommandInfo[]
  pending: boolean
  running?: string
  outcomes: ReadonlyMap<string, Outcome>
  drafts: ReadonlyMap<string, ArgumentsDraft>
  launch(action: AppCommandInfo): void
}) {
  const groups = Map.groupBy(
    actions,
    ({ group }) => (typeof group === 'string' && group.trim()) || 'General',
  )

  return (
    <>
      {Array.from(groups).map(([group, items]) => (
        <section key={group}>
          <h2 className={styles.actionGroupTitle}>{group}</h2>
          {items.map((item) => {
            const config = hasFields(item)
            const outcome = outcomes.get(item.id)
            let status = config ? 'Configure' : 'Run'

            if (outcome) {
              status = outcome.ok ? 'Succeeded' : 'Failed'
            }

            if (drafts.has(item.id) && (!outcome || outcome.ok)) {
              status = 'Draft'
            }

            if (running === item.id) {
              status = 'Running'
            }

            if (!item.availability.ready) {
              status = item.availability.reason ?? 'Action unavailable'
            }

            return (
              <button
                key={item.id}
                type="button"
                className={styles.actionRow}
                aria-label={`${config ? 'Configure' : 'Run'} ${item.title}, ${status}`}
                disabled={!item.availability.ready || pending}
                onClick={() => launch(item)}
              >
                <span>{item.title}</span>
                <span className={styles.meta}>{status}</span>
              </button>
            )
          })}
        </section>
      ))}
      {actions.length === 0 && <p className={styles.empty}>No registered actions.</p>}
    </>
  )
}

function LiveOutcome({
  outcome,
  title,
  dismiss,
}: {
  outcome: Outcome
  title?: string
  dismiss?(): void
}) {
  const [expanded, setExpanded] = useState(false)

  const section = useRef<HTMLElement>(null)

  useEffect(() => {
    section.current?.scrollIntoView({ block: 'nearest' })
  }, [outcome, expanded])

  return (
    <section ref={section} className={styles.outcome}>
      <div className={styles.inline}>
        <strong
          className={cx(
            styles.outcomeStatus,
            styles.fill,
            outcome.ok ? styles.success : styles.error,
          )}
          role="status"
        >
          {title && `${title} · `}
          {outcome.ok ? 'Succeeded' : 'Failed'}
        </strong>
        {outcome.ok && outcome.result && (
          <button
            className={styles.button}
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Hide details' : 'Details'}
          </button>
        )}
        {dismiss && (
          <button type="button" className={styles.button} onClick={dismiss}>
            Dismiss
          </button>
        )}
      </div>
      {!outcome.ok && <p className={styles.error}>{outcome.message}</p>}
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
  action: AppCommandInfo
  outcome?: Outcome
  error?: FieldIssue
  pending: boolean
  back(): void
  input: ArgumentsDraft
  setInput(input: ArgumentsDraft): void
}) {
  return (
    <form
      className={cx(styles.content, styles.form)}
      aria-label={action.title}
      onSubmit={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (!event.defaultPrevented && event.key === 'Escape') {
          back()
        }
      }}
    >
      <button type="button" className={styles.button} aria-label="Back to actions" onClick={back}>
        <Icon name="left" /> Back to actions <kbd className={styles.meta}>Esc</kbd>
      </button>
      <h2>{action.title}</h2>
      {action.description && <p className={styles.meta}>{action.description}</p>}
      {action.effects?.summary && <p className={styles.meta}>{action.effects.summary}</p>}
      <ActionArguments {...{ action, input, setInput, pending, error }}>
        {outcome && <LiveOutcome outcome={outcome} />}
      </ActionArguments>
    </form>
  )
}
