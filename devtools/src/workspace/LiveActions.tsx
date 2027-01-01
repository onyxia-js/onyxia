import { ActionRow } from './ActionRow.js'
import { useActionFilter } from './useActionFilter.js'
import { ResultDetails } from './ResultDetails.js'
import { ActionArguments } from './ActionArguments.js'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Menu } from '../ui/menu.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AppCommandInfo } from 'onyxia/app-commands'
import {
  type ArgumentsDraft,
  type FieldIssue,
  actionEditorKey,
  actionFields,
  initialArguments,
  parseArguments,
} from './action-input.js'

import type { Outcome } from '../protocol.js'
import type { DevtoolsTabProps } from '../ui/contributions.js'
import { Icon } from '../ui/Icon.js'

type ActionDraft = { input: ArgumentsDraft; submitted: boolean }
type LiveCommand = AppCommandInfo & { editorKey: string; rowTitle: string }

function liveCommands(items: readonly AppCommandInfo[]) {
  const commands = items.map((item) => ({
    ...item,
    group: (typeof item.group === 'string' && item.group.trim()) || 'General',
    editorKey: actionEditorKey(item),
  }))

  const byTitle = Map.groupBy(commands, (item) => item.title)

  return commands.map((item) => {
    const { title, group, id } = item
    const matches = byTitle.get(title)!

    if (matches.length === 1) {
      return { ...item, rowTitle: title }
    }

    // The list already has group headings. Menus and editors stand alone.
    const sameGroup = matches.some((other) => other !== item && other.group === group)
    const label = title + ' · ' + (sameGroup ? id : group)

    return { ...item, title: label, rowTitle: sameGroup ? label : title }
  })
}

export function LiveActions({ session, send }: Extract<DevtoolsTabProps, { mode: 'live' }>) {
  const [open, setOpen] = useState<string>()
  const [runs, setRuns] = useState<{
    pending?: { editorKey: string }
    outcomes: Map<string, Outcome>
    drafts: Map<string, ActionDraft>
    showResult?: string
  }>(() => ({ outcomes: new Map(), drafts: new Map() }))

  const { pending, outcomes, drafts, showResult } = runs
  const running = pending?.editorKey
  const [input, setInput] = useState<ArgumentsDraft>({})
  const [error, setError] = useState<FieldIssue>()
  const actions = useMemo(() => liveCommands(session.snapshot.actions), [session.snapshot.actions])
  const groups = Map.groupBy(actions, (item) => item.group)

  const filtered = useActionFilter(Array.from(groups, ([title, actions]) => ({ title, actions })))

  const action = actions.find(({ editorKey }) => editorKey === open)
  const results = actions.filter((item) => outcomes.has(item.editorKey))

  const result = results.find((item) => item.editorKey === showResult)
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

  const removedPending =
    pending && !actions.some(({ editorKey }) => editorKey === pending.editorKey)

  const remaining = actions.filter((item) => drafts.has(item.editorKey))

  if (removedPending || results.length !== outcomes.size || remaining.length !== drafts.size) {
    setRuns({
      pending: removedPending ? undefined : pending,
      drafts: new Map(remaining.map(({ editorKey }) => [editorKey, drafts.get(editorKey)!])),
      outcomes: new Map(results.map(({ editorKey }) => [editorKey, outcomes.get(editorKey)!])),
      showResult: result?.editorKey,
    })
  }

  function back() {
    if (action) {
      filtered.returnTo(action.id)
      closeEditor()
    }
  }

  function setShowResult(editorKey: string | undefined) {
    setRuns((current) => ({ ...current, showResult: editorKey }))
  }

  async function run({ id, editorKey }: LiveCommand, args: Record<string, unknown>) {
    const request = { editorKey }
    const submittedDraft = drafts.get(editorKey)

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

      if (submittedDraft && drafts.get(editorKey) === submittedDraft) {
        if (outcome.ok) {
          drafts.delete(editorKey)
        } else {
          drafts.set(editorKey, { ...submittedDraft, submitted: true })
        }
      }

      return {
        drafts,
        outcomes: new Map(current.outcomes).set(editorKey, outcome),
        showResult: editorKey,
      }
    })
  }

  function launch(item: LiveCommand) {
    if (hasFields(item)) {
      setShowResult(undefined)
      setInput(drafts.get(item.editorKey)?.input ?? initialArguments(item))
      setError(undefined)
      setOpen(item.editorKey)
    } else {
      void run(item, {})
    }
  }

  function edit(item: LiveCommand, value?: ArgumentsDraft) {
    setRuns((current) => {
      const drafts = new Map(current.drafts)

      if (value) {
        drafts.set(item.editorKey, { input: value, submitted: false })
      } else {
        drafts.delete(item.editorKey)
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
      void run(action, parsed.value)
    }
  }

  return (
    <div
      className={styles.tabGrid}
      onKeyDown={(event) => {
        if (
          action &&
          !event.defaultPrevented &&
          !event.nativeEvent.isComposing &&
          event.key === 'Escape'
        ) {
          event.preventDefault()
          back()
        }
      }}
    >
      {!action && filtered.toolbar}
      {action && !action.availability.ready && (
        <p role="status" className={cx(styles.noticeCell, styles.status)}>
          {action.availability.reason ?? 'Action unavailable.'}
        </p>
      )}
      <div className={styles.bodyCell} data-choice-boundary="">
        {action ? (
          <ActionEditor
            key={action.editorKey}
            action={action}
            outcome={showResult === action.editorKey ? outcomes.get(action.editorKey) : undefined}
            setInput={(value) => edit(action, value)}
            input={input}
            error={error}
            back={back}
            pending={busy}
          />
        ) : (
          <div className={cx(styles.content, styles.actionList)}>
            {result && (
              <LiveOutcome
                key={result.editorKey}
                title={result.title}
                outcome={outcomes.get(result.editorKey)!}
                dismiss={() => setShowResult(undefined)}
              />
            )}
            <ActionList
              groups={filtered.groups}
              rowRef={filtered.rowRef}
              pending={busy}
              running={running}
              outcomes={outcomes}
              drafts={drafts}
              launch={launch}
            />
            {filtered.empty}
          </div>
        )}
      </div>
      {action ? (
        <footer className={cx(styles.footerCell, styles.actionFooter)}>
          {!busy && drafts.has(action.editorKey) && (
            <button type="button" className={styles.button} onClick={() => edit(action)}>
              <Icon name="trash" />
              <span>Discard draft</span>
            </button>
          )}
          <button
            type="button"
            className={cx(styles.button, styles.primary)}
            aria-label={busy ? `Running ${action.title}…` : `Run ${action.title}`}
            disabled={!action.availability.ready}
            aria-disabled={busy || undefined}
            onClick={submitAction}
          >
            <Icon name={busy ? 'clock' : 'play'} />
            <span
              role={busy ? 'status' : undefined}
              aria-label={busy ? `Running ${action.title}…` : undefined}
            >
              {busy ? 'Running…' : 'Run action'}
            </span>
          </button>
        </footer>
      ) : (
        results.length > 0 && (
          <footer className={cx(styles.footerCell, styles.actionFooter)}>
            <Menu
              label="Results"
              above
              actions={results.map(({ editorKey, title }) => ({
                label: title,
                run: () => setShowResult(editorKey),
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
  rowRef,
  groups,
  pending,
  running,
  outcomes,
  drafts,
  launch,
}: {
  rowRef: ReturnType<typeof useActionFilter>['rowRef']
  groups: { title: string; actions: LiveCommand[] }[]
  pending: boolean
  running?: string
  outcomes: ReadonlyMap<string, Outcome>
  drafts: ReadonlyMap<string, ActionDraft>
  launch(action: LiveCommand): void
}) {
  return (
    <>
      {groups.map(({ title: group, actions: items }) => (
        <section key={group}>
          {(group !== 'General' || groups.length > 1) && (
            <h2 className={styles.actionGroupTitle}>{group}</h2>
          )}
          {items.map((item) => {
            const config = hasFields(item)
            const outcome = outcomes.get(item.editorKey)
            let status: string | undefined

            if (outcome) {
              status = outcome.ok ? 'Succeeded' : 'Failed'
            }

            if (drafts.get(item.editorKey)?.submitted === false) {
              status = 'Draft'
            }

            if (running === item.editorKey) {
              status = 'Running'
            }

            if (!item.availability.ready) {
              status = item.availability.reason ?? 'Action unavailable'
            }

            return (
              <ActionRow
                key={item.editorKey}
                rowRef={rowRef(item.id)}
                title={item.rowTitle}
                label={item.title}
                configure={config}
                status={status}
                disabled={!item.availability.ready || (pending && running !== item.editorKey)}
                running={running === item.editorKey}
                onClick={() => launch(item)}
              />
            )
          })}
        </section>
      ))}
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
            <Icon name={expanded ? 'down' : 'right'} />
            {expanded ? 'Hide details' : 'Details'}
          </button>
        )}
        {dismiss && (
          <button
            type="button"
            className={cx(styles.button, styles.iconButton)}
            aria-label="Dismiss"
            onClick={dismiss}
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {!outcome.ok && <p className={styles.error}>{outcome.message}</p>}
      {expanded && outcome.ok && outcome.result && <ResultDetails value={outcome.result} />}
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
