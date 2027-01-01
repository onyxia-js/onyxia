import { wordFilter } from '../ui/wordFilter.js'
import { GrowingText, PanelFilter } from '../ui/Editors.js'
import { ColorTweak } from './ColorTweak.js'
import type { JSX } from 'one/jsx-runtime'
import { useEffect, useRef, useState } from 'react'
import { EasingEditor, Slider, SpringEditor, Switch, XYPad } from 'onyxia/controls'

import { isCubicBezier, isSpringParameters, isXYPoint } from '../values.js'
import { cx } from 'onyxia/cx'
import type { TweakEntry, TweakValue } from 'onyxia/tweaks'
import type { Command, Outcome } from '../protocol.js'
import type { DevtoolsTabProps } from '../ui/contributions.js'
import styles from '../ui/devtools.module.css'
import { parseTweakNumber, stepTweakNumber } from './tweak-number.js'
import { Choice } from '../ui/Choice.js'
import { Icon } from '../ui/Icon.js'

type KeyEvent = Parameters<NonNullable<JSX.IntrinsicElements['main']['onKeyDown']>>[0]

export function LiveTweaksPanel({ session, send }: Extract<DevtoolsTabProps, { mode: 'live' }>) {
  const [query, setQuery] = useState('')
  const { tweaks } = session.snapshot
  const edit = useTweakCommands(send, tweaks)

  return (
    <div className={styles.tabGrid}>
      {(tweaks.length > 1 || !!query) && (
        <div className={cx(styles.toolbarCell, styles.toolbar, styles.editorToolbar)}>
          <PanelFilter label="Filter tweaks" query={query} setQuery={setQuery} />
        </div>
      )}
      <div className={styles.bodyCell} data-choice-boundary="">
        <LiveTweaks entries={tweaks} query={query} edit={edit} />
      </div>
      {edit.feedback && (
        <p role="status" className={cx(styles.footerCell, styles.status)}>
          {edit.feedback}
        </p>
      )}
    </div>
  )
}

type TweakCommand = Extract<Command, { type: 'tweak.set' | 'tweak.revert' }>

function confirmation(name: string, command: TweakCommand) {
  if (command.type === 'tweak.revert') {
    return `Reverted ${name}`
  }

  const { value } = command

  if (typeof value === 'number') {
    return `${name} set to ${value}`
  }

  if (typeof value === 'boolean') {
    return `${name} turned ${value ? 'on' : 'off'}`
  }

  // Free-form text and structured values stay in the editor.
  return `Updated ${name}`
}

// A mounted component can change editor type while keeping the same tweak ID.
function editorKey(tweak: TweakEntry) {
  return tweak.id + ':' + tweak.input.type
}

export function useTweakCommands(
  send: (command: Command) => Promise<Outcome>,
  entries: readonly TweakEntry[],
) {
  const [status, setStatus] = useState<{
    key: string
    feedback: string
    phase: 'pending' | 'success' | 'error'
  }>()

  useEffect(() => {
    if (status?.phase !== 'success') {
      return
    }

    const timer = setTimeout(() => {
      setStatus((current) => (current === status ? undefined : current))
    }, 2500)

    return () => clearTimeout(timer)
  }, [status])

  if (status && !entries.some((entry) => editorKey(entry) === status.key)) {
    setStatus(undefined)
  }

  async function submit(tweak: TweakEntry, command: TweakCommand) {
    const { name } = tweak
    const key = editorKey(tweak)
    const request = { key, phase: 'pending' as const, feedback: `Updating ${name}…` }

    setStatus(request)

    let outcome: Outcome

    try {
      outcome = await send(command)
    } catch {
      outcome = { ok: false, message: `Could not update ${name}.` }
    }

    const feedback = outcome.ok ? confirmation(name, command) : outcome.message

    setStatus((current) =>
      current === request ? { key, phase: outcome.ok ? 'success' : 'error', feedback } : current,
    )

    return outcome.ok
  }

  function clearError(tweak: TweakEntry) {
    if (status?.phase === 'error' && status.key === editorKey(tweak)) {
      setStatus((current) => (current === status ? undefined : current))
    }
  }

  return { feedback: status?.feedback, pending: status?.phase === 'pending', submit, clearError }
}

export function LiveTweaks({
  entries,
  query,
  edit,
  scoped = false,
}: {
  entries: readonly TweakEntry[]
  query: string
  edit: ReturnType<typeof useTweakCommands>
  scoped?: boolean
}) {
  const matches = wordFilter(query)
  const groupName = ({ group }: TweakEntry) =>
    (typeof group === 'string' && group.trim()) || 'General'

  const groups = Map.groupBy(entries, groupName)
  const visible = new Set(entries.filter((tweak) => matches(groupName(tweak), tweak.name)))
  const visibleGroups = new Set(Array.from(visible, groupName))

  const Heading = scoped ? 'h3' : 'h2'

  return (
    <div className={scoped ? undefined : styles.editorContent}>
      {Array.from(groups, ([group, tweaks]) => (
        <section className={styles.editorGroup} key={group} hidden={!visibleGroups.has(group)}>
          {(visibleGroups.size > 1 || (!scoped && group !== 'General')) && (
            <Heading className={styles.editorHeading}>{group}</Heading>
          )}
          {tweaks.map((tweak) => (
            <TweakEditor
              key={editorKey(tweak)}
              visible={visible.has(tweak)}
              tweak={tweak}
              pending={edit.pending}
              onEdit={() => edit.clearError(tweak)}
              set={(value) => edit.submit(tweak, { type: 'tweak.set', id: tweak.id, value })}
              revert={() => edit.submit(tweak, { type: 'tweak.revert', id: tweak.id })}
            />
          ))}
        </section>
      ))}
      {!visible.size && (
        <p className={styles.empty}>
          {entries.length ? 'No tweaks match your filter.' : 'No mounted tweaks.'}
        </p>
      )}
    </div>
  )
}

function renderReplay(label: string, replay: () => void) {
  return (
    <button
      className={cx(styles.button, styles.iconButton)}
      type="button"
      aria-label={label}
      onClick={replay}
    >
      <Icon name="play" />
    </button>
  )
}

export function TweakEditor({
  visible,
  tweak,
  pending,
  onEdit,
  set,
  revert,
}: {
  visible: boolean
  tweak: TweakEntry
  pending: boolean
  onEdit?(): void
  set(value: TweakValue): Promise<boolean>
  revert(): Promise<boolean>
}) {
  const field = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  const [draft, setDraft] = useState<{ text: string; error?: string }>()

  // Filtering should hide the controls without discarding their draft.
  if (!visible) {
    return null
  }

  const current = tweak.override ?? tweak.value
  const { input, name } = tweak
  const separate = input.type === 'xy' || input.type === 'easing' || input.type === 'spring'
  const localDraft =
    tweak.override === null &&
    draft !== undefined &&
    (input.type === 'number' || input.type === 'string')

  const dirty = tweak.override !== null || localDraft
  const number = input.type === 'number'
  const typed = input.type === 'number' && draft ? parseTweakNumber(draft.text, input) : undefined
  const bounds =
    input.type === 'number' &&
    input.min !== undefined &&
    input.max !== undefined &&
    Number.isFinite(input.min) &&
    Number.isFinite(input.max) &&
    input.max > input.min
      ? { min: input.min, max: input.max }
      : undefined

  async function finish(update: Promise<boolean>) {
    if (await update) {
      // The user may have started another draft while the app was replying.
      setDraft((current) => (current === draft ? undefined : current))
    }
  }

  function commit(value: TweakValue) {
    void finish(set(value))
  }

  function saveText(text: string) {
    if (input.type !== 'number') {
      commit(text)
      return
    }

    const parsed = parseTweakNumber(text, input)

    if (parsed.value !== undefined) {
      commit(parsed.value)
    } else {
      setDraft({ text, error: parsed.error })
    }
  }

  function changeDraft(text?: string) {
    onEdit?.()
    setDraft(text === undefined ? undefined : { text })
  }

  const fieldProps = {
    ref: (node: HTMLInputElement | HTMLTextAreaElement | null) => {
      field.current = node
    },
    'aria-label': name,
    'aria-invalid': Boolean(draft?.error),
    value: draft?.text ?? String(current),
    onKeyDown(event: KeyEvent) {
      if (event.nativeEvent.isComposing || event.defaultPrevented) {
        return
      }

      if (event.key === 'Escape' && draft !== undefined) {
        event.preventDefault()
        changeDraft()
      }

      if (event.key === 'Enter' && (number || !event.shiftKey)) {
        event.preventDefault()
        if (!pending && draft !== undefined) {
          saveText(draft.text)
        }
      }
    },
  }

  if (input.type === 'color' && typeof current === 'string') {
    return (
      <ColorTweak
        name={name}
        value={current}
        disabled={pending}
        dirty={tweak.override !== null}
        commit={commit}
        revert={() => void finish(revert())}
      />
    )
  }

  return (
    <div>
      <div className={cx(styles.editorRow, dirty && styles.dirty)}>
        <span className={styles.fill}>{name}</span>
        {input.type === 'boolean' ? (
          <Switch
            size="small"
            aria-label={name}
            checked={current === true}
            disabled={pending}
            onCheckedChange={(checked) => void set(checked)}
          />
        ) : separate ? null : (
          <div className={cx(styles.editorValue, styles.liveValue)}>
            {input.type === 'select' ? (
              <Choice
                focusableWhenDisabled
                label={name}
                disabled={pending}
                value={
                  typeof current === 'string' || typeof current === 'number' ? current : undefined
                }
                options={input.options}
                onChange={commit}
              />
            ) : (
              <>
                {input.type === 'number' && typeof current === 'number' && (
                  <NumberStep
                    tweak={name}
                    value={typed?.value ?? current}
                    input={input}
                    disabled={pending || Boolean(typed?.error)}
                    set={commit}
                  />
                )}
                {number ? (
                  <input
                    {...fieldProps}
                    className={styles.input}
                    inputMode="decimal"
                    onInput={(event) => changeDraft(event.currentTarget.value)}
                  />
                ) : (
                  <GrowingText {...fieldProps} onValueChange={changeDraft} />
                )}
                <button
                  className={cx(styles.button, styles.iconButton)}
                  type="button"
                  disabled={pending || draft === undefined}
                  aria-label={`Apply ${name}`}
                  onClick={() => {
                    if (draft !== undefined) {
                      field.current?.focus()
                      saveText(draft.text)
                    }
                  }}
                >
                  <Icon name="check" />
                </button>
              </>
            )}
          </div>
        )}
        <button
          className={cx(styles.button, styles.iconButton, styles.revert)}
          type="button"
          aria-label={localDraft ? `Discard ${name} draft` : `Revert ${name}`}
          disabled={pending || !dirty}
          onClick={() => {
            field.current?.focus()
            if (localDraft) {
              changeDraft()
            } else {
              void finish(revert())
            }
          }}
        >
          <Icon name={localDraft ? 'close' : 'revert'} />
        </button>
      </div>
      {input.type === 'spring' && isSpringParameters(current) && (
        <SpringEditor
          renderReplay={renderReplay}
          className={styles.tweakSpring}
          label={name}
          value={current}
          disabled={pending}
          onValueChange={(spring) => void set(spring)}
        />
      )}
      {input.type === 'easing' && isCubicBezier(current) && (
        <EasingEditor
          renderReplay={renderReplay}
          className={styles.tweakEasing}
          renderPreset={(field) => <Choice {...field} focusableWhenDisabled />}
          label={name}
          value={current}
          disabled={pending}
          onValueChange={(curve) => void set(curve)}
        />
      )}
      {input.type === 'xy' && isXYPoint(current) && (
        <XYPad
          className={styles.tweakPad}
          label={name}
          value={current}
          xAxis={input.xAxis}
          yAxis={input.yAxis}
          disabled={pending}
          onValueChange={(point) => void set(point)}
        />
      )}
      {input.type === 'number' && bounds && typeof current === 'number' && (
        <TweakSlider
          name={name}
          value={typed?.value ?? current}
          min={bounds.min}
          max={bounds.max}
          step={input.step}
          disabled={pending}
          commit={commit}
        />
      )}
      {draft?.error && (
        <p className={styles.error} role="alert">
          {draft.error}
        </p>
      )}
    </div>
  )
}

function TweakSlider({
  name,
  value,
  min,
  max,
  step,
  disabled,
  commit,
}: {
  name: string
  value: number
  min: number
  max: number
  step?: number
  disabled: boolean
  commit(value: number): void
}) {
  const [preview, setPreview] = useState<number>()

  return (
    <Slider
      className={styles.tweakSlider}
      aria-label={`Adjust ${name}`}
      value={preview ?? value}
      min={min}
      max={max}
      step={step && Number.isFinite(step) && step > 0 ? step : 1}
      disabled={disabled}
      onValueChange={setPreview}
      onValueCommit={(next) => {
        setPreview(undefined)
        if (next !== value) {
          commit(next)
        }
      }}
    />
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
  set(value: number): void
}) {
  const step = input.step && input.step > 0 ? input.step : 1
  const up = stepTweakNumber(value, step)
  const down = stepTweakNumber(value, -step)

  // Keep the focused button in place across replies, including the last step.
  function buttonProps(next: number, allowed: boolean) {
    const blocked = disabled || !Number.isFinite(next) || !allowed

    return {
      'aria-disabled': blocked || undefined,
      tabIndex: blocked ? -1 : undefined,
      onClick: blocked ? undefined : () => set(next),
    }
  }

  return (
    <div className={styles.inline}>
      <button
        className={cx(styles.button, styles.iconButton)}
        type="button"
        aria-label={`Decrease ${tweak}`}
        {...buttonProps(down, down < value && down >= (input.min ?? -Infinity))}
      >
        <Icon name="minus" />
      </button>
      <button
        className={cx(styles.button, styles.iconButton)}
        type="button"
        aria-label={`Increase ${tweak}`}
        {...buttonProps(up, up > value && up <= (input.max ?? Infinity))}
      >
        <Icon name="plus" />
      </button>
    </div>
  )
}
