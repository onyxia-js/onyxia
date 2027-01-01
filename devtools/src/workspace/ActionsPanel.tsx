import { ActionRow, ActionRows } from './ActionRow.js'
import { useActionFilter } from './useActionFilter.js'
import { ResultDetails } from './ResultDetails.js'
import { cx } from 'onyxia/cx'
import styles from '../ui/devtools.module.css'
import { Menu } from '../ui/menu.js'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/Icon.js'
import { type Action, actionGroups } from './demo.js'

export type ActionResult = {
  action: Action
  input: Record<string, string>
  failed: boolean
  data: string | Record<string, string | boolean>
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
            {result && <Result result={result} />}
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
          {filtered.empty}
          <ActionRows>
            {filtered.groups.map((group) => (
              <section key={group.title}>
                <h2 className={styles.actionGroupTitle}>{group.title}</h2>
                {group.actions.map((item) => {
                  const outcome = results.find((result) => result.action.id === item.id)

                  const draft = drafts.get(item.id)
                  const status = outcome ? (outcome.failed ? 'Failed' : 'Succeeded') : undefined

                  return (
                    <ActionRow
                      key={item.id}
                      rowRef={filtered.rowRef(item.id)}
                      title={item.title}
                      configure={!!item.fields}
                      status={draft && draft !== outcome?.input ? 'Draft' : status}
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
          {result && (
            <Result
              key={result.action.id}
              result={result}
              close={() => {
                setDetail(undefined)
                resultsButton.current?.focus()
              }}
            />
          )}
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

function Result({ result, close }: { result: ActionResult; close?: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const section = useRef<HTMLElement>(null)

  useEffect(() => {
    section.current?.scrollIntoView({ block: 'nearest' })
  }, [result, expanded])

  return (
    <section ref={section} className={styles.outcome} aria-label={`${result.action.title} result`}>
      {close && <p className={styles.meta}>{result.action.title} result</p>}
      <div className={styles.inline}>
        <strong
          className={cx(
            result.failed ? styles.error : styles.success,
            styles.fill,
            styles.outcomeStatus,
          )}
          role="status"
        >
          {result.failed ? 'Failed' : 'Succeeded'}
        </strong>
        {!result.failed && (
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
        {close && (
          <button
            type="button"
            className={cx(styles.button, styles.iconButton)}
            aria-label="Dismiss"
            onClick={close}
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {(expanded || result.failed) && <ResultDetails value={result.data} />}
    </section>
  )
}
