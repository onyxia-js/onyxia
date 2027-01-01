import { ActionRow, ActionRows } from './ActionRow.js'
import { useActionFilter } from './useActionFilter.js'
import type { Outcome } from '../protocol.js'
import { ActionOutcome } from './ResultDetails.js'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Menu } from '../ui/menu.js'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/Icon.js'
import { type Action, actionGroups } from './demo.js'

export type ActionResult = {
  action: Action
  input: Record<string, string>
  outcome: Outcome
}

function defaults(action: Action) {
  return Object.fromEntries((action.fields ?? []).map((field) => [field.id, field.initial]))
}

export function ActionsPanel({
  drafts,
  editDraft,
  results,
  run,
}: {
  drafts: ReadonlyMap<string, Record<string, string>>
  editDraft(id: string, input?: Record<string, string>): void
  results: ActionResult[]
  run: (action: Action, input?: Record<string, string>) => void
}) {
  const [action, setAction] = useState<Action>()
  const [detail, setDetail] = useState<string>()
  const resultsButton = useRef<HTMLButtonElement>(null)
  const filtered = useActionFilter(actionGroups)
  const firstField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (action) {
      firstField.current?.focus()
    }
  }, [action])

  const result = results.find((item) => item.action.id === detail)

  if (action) {
    const input = drafts.get(action.id) ?? result?.input ?? defaults(action)
    const back = () => {
      filtered.returnTo(action.id)
      setAction(undefined)
    }

    return (
      <form
        className={styles.tabGrid}
        onSubmit={(event) => {
          event.preventDefault()
          setDetail(action.id)
          run(action, input)
        }}
        onKeyDown={(event) => {
          if (!event.defaultPrevented && !event.nativeEvent.isComposing && event.key === 'Escape') {
            event.preventDefault()
            back()
          }
        }}
      >
        <div className={styles.bodyCell}>
          <div className={cx(styles.content, styles.form)}>
            <button
              type="button"
              className={styles.button}
              aria-label="Back to actions"
              onClick={back}
            >
              <Icon name="left" /> Back to actions <kbd className={styles.meta}>Esc</kbd>
            </button>
            <h2>{action.title}</h2>
            <p className={styles.meta}>{action.description}</p>
            {action.fields?.map((field, index) => (
              <label key={field.id} className={styles.field}>
                {field.label}
                <input
                  className={styles.input}
                  ref={index === 0 ? firstField : undefined}
                  value={input[field.id]}
                  required
                  onChange={(event) => {
                    setDetail(undefined)
                    editDraft(action.id, { ...input, [field.id]: event.currentTarget.value })
                  }}
                />
              </label>
            ))}
            {result && <ActionOutcome outcome={result.outcome} title={result.action.title} />}
          </div>
        </div>
        <footer className={cx(styles.footerCell, styles.actionFooter)}>
          {drafts.has(action.id) && (
            <button
              type="button"
              className={styles.button}
              onClick={() => {
                editDraft(action.id)
                setDetail(undefined)
                firstField.current?.focus()
              }}
            >
              <Icon name="trash" /> Discard draft
            </button>
          )}
          <button
            className={cx(styles.button, styles.primary)}
            type="submit"
            aria-label="Run action"
          >
            <Icon name="play" /> Run action <kbd>Enter</kbd>
          </button>
        </footer>
      </form>
    )
  }

  return (
    <div className={styles.tabGrid}>
      {filtered.toolbar}
      <div className={styles.bodyCell}>
        <div className={cx(styles.content, styles.actionList)}>
          {result && (
            <ActionOutcome
              key={result.action.id}
              outcome={result.outcome}
              title={result.action.title}
              dismiss={() => {
                setDetail(undefined)
                resultsButton.current?.focus()
              }}
            />
          )}
          {filtered.empty}
          <ActionRows>
            {filtered.groups.map((group) => (
              <section key={group.title}>
                <h2 className={styles.actionGroupTitle}>{group.title}</h2>
                {group.actions.map((item) => {
                  const previous = results.find((result) => result.action.id === item.id)

                  const draft = drafts.get(item.id)
                  const status = previous
                    ? previous.outcome.ok
                      ? 'Succeeded'
                      : 'Failed'
                    : undefined

                  return (
                    <ActionRow
                      key={item.id}
                      rowRef={filtered.rowRef(item.id)}
                      title={item.title}
                      configure={!!item.fields}
                      status={draft && draft !== previous?.input ? 'Draft' : status}
                      onClick={() => {
                        if (item.fields) {
                          setDetail(undefined)
                          setAction(item)
                        } else {
                          setDetail(item.id)
                          run(item)
                        }
                      }}
                    />
                  )
                })}
              </section>
            ))}
          </ActionRows>
        </div>
      </div>
      {results.length > 0 && (
        <footer className={cx(styles.footerCell, styles.actionFooter)}>
          <Menu
            ref={resultsButton}
            label="Results"
            above
            actions={results.map(({ action }) => ({
              id: action.id,
              label: action.title,
              run: () => setDetail(action.id),
            }))}
          >
            Results <Icon name="down" />
          </Menu>
        </footer>
      )}
    </div>
  )
}
