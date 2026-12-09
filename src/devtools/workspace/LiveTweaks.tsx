import styles from '../ui/devtools.module.css'
import { useState } from 'react'
import type { TweakEntry, TweakValue } from '../../tweaks/index.js'
import type { Command } from '../protocol.js'
import type { DevtoolsTabProps } from '../ui/contributions.js'
import { Icon } from '../ui/Icon.js'

export function LiveTweaksPanel({
  session,
  send,
}: Extract<DevtoolsTabProps, { mode: 'live' }>) {
  const [query, setQuery] = useState('')
  const [feedback, setFeedback] = useState('')
  const [pending, setPending] = useState(false)

  async function submitTweak(command: Command) {
    setPending(true)
    setFeedback('')
    try {
      const outcome = await send(command)

      setFeedback(outcome.ok ? 'Done' : outcome.message)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <div className={`${styles['dt-toolbar']} ${styles['dt-editor-toolbar']}`}>
        <input
          className={`${styles['dt-input']} ${styles['dt-fill']}`}
          aria-label="Filter tweaks"
          placeholder="Filter tweaks"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
      </div>
      <div className={`${styles['dt-scroll']} ${styles['dt-live-scroll']}`}>
        <LiveTweaks
          entries={session.snapshot.tweaks}
          query={query}
          pending={pending}
          submit={submitTweak}
        />
      </div>
      {feedback && (
        <p role="status" className={styles['dt-status']}>
          {feedback}
        </p>
      )}
    </>
  )
}

function LiveTweaks({
  entries,
  query,
  pending,
  submit,
}: {
  entries: readonly TweakEntry[]
  query: string
  pending: boolean
  submit(command: Command): Promise<void>
}) {
  const filter = query.trim().toLowerCase()
  const groups = Map.groupBy(
    entries,
    ({ group }) => (typeof group === 'string' && group.trim()) || 'General',
  )

  const visibleGroups = Array.from(groups, ([group, tweaks]) => ({
    group,
    tweaks: group.toLowerCase().includes(filter)
      ? tweaks
      : tweaks.filter(({ name }) => name.toLowerCase().includes(filter)),
  })).filter(({ tweaks }) => tweaks.length > 0)

  return (
    <div className={styles['dt-editor-content']}>
      {visibleGroups.map(({ group, tweaks }) => (
        <section className={styles['dt-editor-group']} key={group}>
          <h2 className={styles['dt-editor-heading']}>{group}</h2>
          {tweaks.map((tweak) => (
            <TweakEditor
              key={tweak.id}
              tweak={tweak}
              pending={pending}
              set={(value) =>
                submit({ type: 'tweak.set', id: tweak.id, value })
              }
              revert={() => submit({ type: 'tweak.revert', id: tweak.id })}
            />
          ))}
        </section>
      ))}
      {visibleGroups.length === 0 && (
        <p className={styles['dt-empty']}>
          {entries.length
            ? 'No tweaks match your filter.'
            : 'No mounted tweaks.'}
        </p>
      )}
    </div>
  )
}

function TweakEditor({
  tweak,
  pending,
  set,
  revert,
}: {
  tweak: TweakEntry
  pending: boolean
  set(value: TweakValue): Promise<void>
  revert(): Promise<void>
}) {
  const current = tweak.override ?? tweak.value
  const [draft, setDraft] = useState<string>()
  const [invalid, setInvalid] = useState(false)
  const { input, name } = tweak
  const number = input.type === 'number'
  const saveText = (text: string) => {
    const value = number ? Number(text) : text
    const rejected = number && (!text.trim() || !Number.isFinite(value))

    setInvalid(rejected)
    if (rejected) {
      return
    }

    setDraft(undefined)
    void set(value)
  }

  return (
    <div>
      <div
        className={
          tweak.override === null
            ? styles['dt-editor-row']
            : `${styles['dt-editor-row']} ${styles['dt-dirty']}`
        }
      >
        <span className={styles['dt-fill']}>{name}</span>
        <div className={styles['dt-editor-value']}>
          {input.type === 'boolean' ? (
            <button
              type="button"
              role="switch"
              className={
                current === true
                  ? `${styles['dt-switch']} ${styles['dt-switch-on']}`
                  : styles['dt-switch']
              }
              aria-label={name}
              aria-checked={current === true}
              disabled={pending}
              onClick={() => void set(current !== true)}
            >
              <span />
            </button>
          ) : input.type === 'select' ? (
            <select
              className={styles['dt-input']}
              aria-label={name}
              disabled={pending}
              value={JSON.stringify(current)}
              onChange={(event) => {
                const selected = event.currentTarget.value
                const value = input.options.find(
                  (option) => JSON.stringify(option) === selected,
                )

                if (value !== undefined) {
                  void set(value)
                }
              }}
            >
              {[...new Set(input.options)].map((option) => (
                <option
                  key={JSON.stringify(option)}
                  value={JSON.stringify(option)}
                >
                  {option}
                </option>
              ))}
            </select>
          ) : (
            <>
              {input.type === 'number' && typeof current === 'number' && (
                <NumberStep
                  tweak={name}
                  value={current}
                  input={input}
                  disabled={pending}
                  set={set}
                />
              )}
              <input
                key={String(current)}
                className={styles['dt-input']}
                aria-label={name}
                aria-invalid={invalid}
                inputMode={number ? 'decimal' : 'text'}
                defaultValue={String(current)}
                onInput={(event) => setDraft(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    !pending &&
                    draft !== undefined
                  ) {
                    saveText(draft)
                  }
                }}
              />
              <button
                className={styles['dt-button']}
                type="button"
                disabled={pending || draft === undefined}
                aria-label={`Apply ${name}`}
                onClick={() => {
                  if (draft !== undefined) {
                    saveText(draft)
                  }
                }}
              >
                Apply
              </button>
            </>
          )}
        </div>
        <button
          className={`${styles['dt-button']} ${styles['dt-icon-button']} ${styles['dt-revert']}`}
          type="button"
          aria-label={`Revert ${name}`}
          disabled={pending || tweak.override === null}
          onClick={() => {
            setInvalid(false)
            setDraft(undefined)
            void revert()
          }}
        >
          <Icon name="revert" />
        </button>
      </div>
      {invalid && (
        <p className={styles['dt-error']} role="alert">
          Enter a number.
        </p>
      )}
    </div>
  )
}

function NumberStep({
  tweak,
  value,
  input,
  disabled,
  set,
}: {
  tweak: string
  value: number
  input: Extract<TweakEntry['input'], { type: 'number' }>
  disabled: boolean
  set(value: number): Promise<void>
}) {
  const step = input.step && input.step > 0 ? input.step : 1
  const up = value + step
  const down = value - step

  return (
    <div className={styles['dt-inline']}>
      <button
        className={`${styles['dt-button']} ${styles['dt-icon-button']}`}
        type="button"
        aria-label={`Decrease ${tweak}`}
        disabled={
          disabled || !Number.isFinite(down) || down < (input.min ?? -Infinity)
        }
        onClick={() => void set(down)}
      >
        <Icon name="minus" />
      </button>
      <button
        className={`${styles['dt-button']} ${styles['dt-icon-button']}`}
        type="button"
        aria-label={`Increase ${tweak}`}
        disabled={
          disabled || !Number.isFinite(up) || up > (input.max ?? Infinity)
        }
        onClick={() => void set(up)}
      >
        <Icon name="plus" />
      </button>
    </div>
  )
}
