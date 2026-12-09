import styles from '../ui/devtools.module.css'
import { Menu } from 'one/ui'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/Icon.js'
import { type Action, actionGroups } from './demo.js'

export type ActionResult = {
  action: Action
  failed: boolean
  data: string | Record<string, string | boolean>
}

export function ActionsPanel({
  results,
  run,
}: {
  results: ActionResult[]
  run: (action: Action, input?: Record<string, string>) => void
}) {
  const [action, setAction] = useState<Action>()
  const [detail, setDetail] = useState<string>()
  const [input, setInput] = useState<Record<string, string>>({})
  const firstField = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (action) {
      firstField.current?.focus()
    }
  }, [action])

  const result = results.find(
    (item) => item.action.id === (action?.id ?? detail),
  )

  if (action) {
    return (
      <form
        className={styles['dt-panel']}
        onSubmit={(event) => {
          event.preventDefault()
          run(action, input)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setAction(undefined)
          }
        }}
      >
        <div className={styles['dt-scroll']}>
          <div className={`${styles['dt-content']} ${styles['dt-form']}`}>
            <button
              type="button"
              className={styles['dt-button']}
              aria-label="Back to actions"
              onClick={() => setAction(undefined)}
            >
              <Icon name="left" /> Back to actions{' '}
              <kbd className={styles['dt-meta']}>Esc</kbd>
            </button>
            <h2>{action.title}</h2>
            <p className={styles['dt-meta']}>{action.description}</p>
            {action.fields?.map((field, index) => (
              <label key={field.id} className={styles['dt-field']}>
                {field.label}
                <input
                  className={styles['dt-input']}
                  ref={index === 0 ? firstField : undefined}
                  value={input[field.id]}
                  required
                  onChange={(event) =>
                    setInput({
                      ...input,
                      [field.id]: event.currentTarget.value,
                    })
                  }
                />
              </label>
            ))}
            {result && <Result result={result} />}
          </div>
        </div>
        <footer className={styles['dt-action-footer']}>
          <button
            className={`${styles['dt-button']} ${styles['dt-primary']}`}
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
    <>
      <div className={styles['dt-scroll']}>
        <div className={`${styles['dt-content']} ${styles['dt-action-list']}`}>
          {actionGroups.map((group) => (
            <section key={group.title}>
              <h2 className={styles['dt-action-group-title']}>{group.title}</h2>
              {group.actions.map((item) => {
                const outcome = results.find(
                  (result) => result.action.id === item.id,
                )

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={styles['dt-action-row']}
                    onClick={() => {
                      if (item.fields) {
                        setInput(
                          Object.fromEntries(
                            item.fields.map((field) => [
                              field.id,
                              field.initial,
                            ]),
                          ),
                        )

                        setAction(item)
                      } else {
                        run(item)
                      }
                    }}
                  >
                    <span>{item.title}</span>
                    <span className={styles['dt-meta']}>
                      {outcome
                        ? outcome.failed
                          ? 'Failed'
                          : 'Succeeded'
                        : item.fields
                          ? 'Configure'
                          : 'Run'}
                    </span>
                  </button>
                )
              })}
            </section>
          ))}
          {result && (
            <Result
              key={result.action.id}
              result={result}
              close={() => setDetail(undefined)}
            />
          )}
        </div>
      </div>
      {results.length > 0 && (
        <footer className={styles['dt-action-footer']}>
          <Menu.Root>
            <Menu.Trigger className={styles['dt-button']}>
              Results <Icon name="down" />
            </Menu.Trigger>
            <Menu.Popup className={styles['dt-menu']} side="top" align="end">
              {results.map(({ action }) => (
                <Menu.Item
                  className={styles['dt-menu-item']}
                  key={action.id}
                  onClick={() => setDetail(action.id)}
                >
                  {action.title}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Root>
        </footer>
      )}
    </>
  )
}

function Result({
  result,
  close,
}: {
  result: ActionResult
  close?: () => void
}) {
  const [expanded, setExpanded] = useState(false)

  return (
    <section
      className={styles['dt-outcome']}
      aria-label={`${result.action.title} result`}
    >
      <div className={styles['dt-inline']}>
        <strong
          className={
            result.failed
              ? `${styles['dt-error']} ${styles['dt-fill']} ${styles['dt-outcome-status']}`
              : `${styles['dt-success']} ${styles['dt-fill']} ${styles['dt-outcome-status']}`
          }
          role="status"
        >
          {result.failed ? 'Failed' : 'Succeeded'}
        </strong>
        {!result.failed && (
          <button
            className={styles['dt-button']}
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Hide details' : 'Details'}
          </button>
        )}
        {close && (
          <button type="button" className={styles['dt-button']} onClick={close}>
            Dismiss
          </button>
        )}
      </div>
      {(expanded || result.failed) && (
        <pre>
          {typeof result.data === 'string'
            ? result.data
            : JSON.stringify(result.data, null, 2)}
        </pre>
      )}
    </section>
  )
}
