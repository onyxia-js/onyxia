import { wordFilter } from '../ui/wordFilter.js'
import { PanelFilter } from '../ui/Editors.js'
import { Popover as PopoverParts } from 'one/ui'
import { One } from 'one'
import { useEffect, useRef, useState } from 'react'
import {
  ColorArea,
  ColorField,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  EasingEditor,
  Slider,
  SpringEditor,
  Switch,
  useColorPickerContext,
  XYPad,
} from 'onyxia/controls'

import { isCubicBezier, isSpringParameters, isXYPoint } from '../values.js'
import { cx } from 'onyxia/cx'
import type { TweakEntry, TweakValue } from 'onyxia/tweaks'
import type { Command, Outcome } from '../protocol.js'
import type { DevtoolsTabProps } from '../ui/contributions.js'
import styles from '../ui/devtools.module.css'
import { parseTweakNumber, stepTweakNumber } from './tweak-number.js'
import { Choice } from '../ui/Choice.js'
import { Icon } from '../ui/Icon.js'

export function LiveTweaksPanel({ session, send }: Extract<DevtoolsTabProps, { mode: 'live' }>) {
  const [query, setQuery] = useState('')
  const { tweaks } = session.snapshot
  const { feedback, pending, submit } = useTweakCommands(send, tweaks)

  return (
    <div className={styles.tabGrid}>
      {(tweaks.length > 1 || !!query) && (
        <div className={cx(styles.toolbarCell, styles.toolbar, styles.editorToolbar)}>
          <PanelFilter label="Filter tweaks" query={query} setQuery={setQuery} />
        </div>
      )}
      <div className={styles.bodyCell} data-choice-boundary="">
        <LiveTweaks entries={tweaks} query={query} pending={pending} submit={submit} />
      </div>
      {feedback && (
        <p role="status" className={cx(styles.footerCell, styles.status)}>
          {feedback}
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

export function useTweakCommands(
  send: (command: Command) => Promise<Outcome>,
  entries: readonly TweakEntry[],
) {
  const [status, setStatus] = useState<{
    id: string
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

  if (status && !entries.some(({ id }) => id === status.id)) {
    setStatus(undefined)
  }

  async function submit(name: string, command: TweakCommand) {
    const request = { id: command.id, phase: 'pending' as const, feedback: `Updating ${name}…` }

    setStatus(request)

    let outcome: Outcome

    try {
      outcome = await send(command)
    } catch {
      outcome = { ok: false, message: `Could not update ${name}.` }
    }

    const feedback = outcome.ok ? confirmation(name, command) : outcome.message

    setStatus((current) =>
      current === request
        ? { id: command.id, phase: outcome.ok ? 'success' : 'error', feedback }
        : current,
    )

    return outcome.ok
  }

  return { feedback: status?.feedback, pending: status?.phase === 'pending', submit }
}

export function LiveTweaks({
  entries,
  query,
  pending,
  submit,
  scoped = false,
}: {
  entries: readonly TweakEntry[]
  query: string
  pending: boolean
  submit: ReturnType<typeof useTweakCommands>['submit']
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
          {(visibleGroups.size > 1 || group !== 'General') && (
            <Heading className={styles.editorHeading}>{group}</Heading>
          )}
          {tweaks.map((tweak) => (
            <TweakEditor
              key={tweak.id}
              visible={visible.has(tweak)}
              tweak={tweak}
              pending={pending}
              set={(value) => submit(tweak.name, { type: 'tweak.set', id: tweak.id, value })}
              revert={() => submit(tweak.name, { type: 'tweak.revert', id: tweak.id })}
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

function TweakEditor({
  visible,
  tweak,
  pending,
  set,
  revert,
}: {
  visible: boolean
  tweak: TweakEntry
  pending: boolean
  set(value: TweakValue): Promise<boolean>
  revert(): Promise<boolean>
}) {
  const [expanded, setExpanded] = useState(false)
  const [draft, setDraft] = useState<{ text: string; error?: string }>()

  // Filtering should hide the controls without discarding their draft.
  if (!visible) {
    return null
  }

  const current = tweak.override ?? tweak.value
  const { input, name } = tweak
  const color =
    input.type === 'color' && typeof current === 'string'
      ? { name, value: current, disabled: pending, commit }
      : undefined

  const separate = input.type === 'xy' || input.type === 'easing' || input.type === 'spring'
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

  return (
    <div>
      <div className={cx(styles.editorRow, tweak.override !== null && styles.dirty)}>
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
            {color ? (
              <TweakColor {...color} expanded={expanded} toggle={() => setExpanded(!expanded)} />
            ) : input.type === 'select' ? (
              <Choice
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
                <input
                  className={styles.input}
                  aria-label={name}
                  aria-invalid={Boolean(draft?.error)}
                  inputMode={number ? 'decimal' : 'text'}
                  value={draft?.text ?? String(current)}
                  onInput={(event) => setDraft({ text: event.currentTarget.value })}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing || event.defaultPrevented) {
                      return
                    }

                    if (event.key === 'Escape' && draft !== undefined) {
                      event.preventDefault()
                      setDraft(undefined)
                    }

                    if (event.key === 'Enter' && !pending && draft !== undefined) {
                      saveText(draft.text)
                    }
                  }}
                />
                <button
                  className={cx(styles.button, styles.iconButton)}
                  type="button"
                  disabled={pending || draft === undefined}
                  aria-label={`Apply ${name}`}
                  onClick={() => {
                    if (draft !== undefined) {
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
          aria-label={`Revert ${name}`}
          disabled={pending || tweak.override === null}
          onClick={() => void finish(revert())}
        >
          <Icon name="revert" />
        </button>
      </div>
      {expanded && color && <InlineColor {...color} close={() => setExpanded(false)} />}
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
          renderPreset={(field) => <Choice {...field} />}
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
          value={current}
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

interface ColorProps {
  name: string
  value: string
  disabled: boolean
  commit(value: string): void
}

function TweakColor({
  expanded,
  toggle,
  ...color
}: ColorProps & { expanded: boolean; toggle(): void }) {
  const { name, value, disabled } = color
  const trigger = {
    className: cx(styles.button, styles.tweakColor),
    'aria-label': `Edit ${name}, ${value}`,
    disabled,
    children: (
      <>
        <span className={styles.tweakSwatch} style={{ backgroundColor: value }} />
        <code>{value}</code>
      </>
    ),
  }

  // A native popover near the bottom of the inspector can place the hex field outside the window.
  if (One.platform !== 'web') {
    return <button type="button" {...trigger} aria-expanded={expanded} onClick={toggle} />
  }

  return (
    <PopoverParts.Root>
      <PopoverParts.Trigger {...trigger} />
      <PopoverParts.Viewport>
        <PopoverParts.Popup
          className={cx(styles.menu, styles.tweakColorPopup)}
          side="bottom"
          align="end"
        >
          <PopoverParts.Title className={styles.editorHeading}>{name}</PopoverParts.Title>
          <ColorEditor {...color} />
        </PopoverParts.Popup>
      </PopoverParts.Viewport>
    </PopoverParts.Root>
  )
}

function InlineColor({ close, ...color }: ColorProps & { close(): void }) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panel.current?.scrollIntoView({ block: 'nearest' })
  }, [])

  return (
    <div ref={panel} className={cx(styles.tweakColorPopup, styles.inlineColor)}>
      <ColorEditor {...color} close={close} />
    </div>
  )
}

function ColorEditor({ name, value, disabled, commit, close }: ColorProps & { close?(): void }) {
  const [preview, setPreview] = useState<string>()

  return (
    <ColorPicker
      label={name}
      format="hex"
      value={preview ?? value}
      className={styles.colorControls}
      disabled={disabled}
      onValueChange={setPreview}
      onValueCommit={(next) => {
        setPreview(undefined)
        if (next !== value) {
          commit(next)
        }
      }}
    >
      <ColorArea className={styles.colorArea} />
      <ColorChannels />
      <div className={styles.inline}>
        <ColorSwatch className={styles.colorSample} />
        <ColorField />
        {close && (
          <button type="button" className={styles.button} onClick={close}>
            <Icon name="check" />
            <span>Done</span>
          </button>
        )}
      </div>
    </ColorPicker>
  )
}

function ColorChannels() {
  const { color, text } = useColorPickerContext()

  return (
    <>
      <div className={styles.colorChannel} data-testid="hue-channel">
        <span>Hue</span>
        <ColorSlider className={cx(styles.fill, styles.hue)} label="Hue" />
        <span>{Math.round(color.h)}°</span>
      </div>
      <div
        className={styles.colorChannel}
        data-testid="opacity-channel"
        style={{ '--dt-opaque-color': text.slice(0, 7) } as One.CSSProperties}
      >
        <span>Opacity</span>
        <ColorSlider className={cx(styles.fill, styles.alpha)} channel="alpha" label="Opacity" />
        <span>{Math.round(color.a * 100)}%</span>
      </div>
    </>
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

  return (
    <div className={styles.inline}>
      <button
        className={cx(styles.button, styles.iconButton)}
        type="button"
        aria-label={`Decrease ${tweak}`}
        disabled={
          disabled || !Number.isFinite(down) || down >= value || down < (input.min ?? -Infinity)
        }
        onClick={() => void set(down)}
      >
        <Icon name="minus" />
      </button>
      <button
        className={cx(styles.button, styles.iconButton)}
        type="button"
        aria-label={`Increase ${tweak}`}
        disabled={disabled || !Number.isFinite(up) || up <= value || up > (input.max ?? Infinity)}
        onClick={() => void set(up)}
      >
        <Icon name="plus" />
      </button>
    </div>
  )
}
