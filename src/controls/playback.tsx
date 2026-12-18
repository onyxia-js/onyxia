import { cx } from 'onyxia/cx/index.js'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { proxy, readonly, useSnapshot } from 'onyxia/valtio/index.js'
import { Slider } from 'onyxia/controls/widgets.js'
import { useStepper } from 'onyxia/controls/design.js'
import { CoordinateField } from 'onyxia/controls/coordinate-field.js'
import styles from './controls.module.css'

type NumericOptions = {
  /** Accessible name. */
  label: string
  /** Current controlled value. */
  value?: number
  /** Initial value. */
  defaultValue?: number
  /** Reports a new value. */
  onValueChange?: (value: number) => void
  /** Blocks interaction. */
  disabled?: boolean
  /** Custom root class. */
  className?: string
}

/** Playback settings for a normalized timeline. */
export type ProgressEditorProps = NumericOptions & {
  /** Additional classes for individual parts. */
  classNames?: Partial<Record<'root' | 'transport' | 'slider', string>>

  /** Seconds per pass. Defaults to one. */
  duration?: number
  /** Start again when reaching the end. */
  loop?: boolean
}

function unit(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

/** Play, pause or seek. A seek interrupts playback and invalidates pending frames. */
export function useProgressEditor(props: ProgressEditorProps) {
  const latest = useRef(props)
  const [session] = useState(() => {
    const state = proxy({ value: unit(props.value ?? props.defaultValue ?? 0), playing: false })
    let frame = 0,
      run = 0

    function pause() {
      run++
      if (state.playing) {
        cancelAnimationFrame(frame)
      }

      state.playing = false
    }

    function publish(next: number) {
      if (latest.current.value === undefined) {
        state.value = next
      }

      latest.current.onValueChange?.(next)
    }

    function seek(n: number) {
      if (!latest.current.disabled) {
        pause()
        publish(unit(n))
      }
    }

    function play() {
      if (state.playing || latest.current.disabled) {
        return
      }

      const token = ++run

      state.playing = true

      let position = state.value === 1 ? 0 : state.value
      let previous = performance.now()
      function tick(now: number) {
        if (token !== run) {
          return
        }

        const { duration = 1, loop } = latest.current

        position += Math.max(0, now - previous) / (1000 * (duration > 0 ? duration : 1))
        previous = now
        if (position >= 1 && !loop) {
          pause()
          publish(1)
          return
        }

        position %= 1
        publish(position)
        if (token === run) {
          frame = requestAnimationFrame(tick)
        }
      }

      frame = requestAnimationFrame(tick)
      if (state.value === 1) {
        publish(0)
      }
    }

    return { state, controller: { state$: readonly(state), pause, play, seek } }
  })

  useLayoutEffect(() => {
    latest.current = props
    if (props.disabled) {
      session.controller.pause()
    }

    if (props.value !== undefined) {
      session.state.value = unit(props.value)
    }
  }, [props, session])

  useEffect(() => session.controller.pause, [session])
  return session.controller
}

function Transport({
  control,
  className,
  disabled,
}: {
  className?: string
  control: ReturnType<typeof useProgressEditor>
  disabled?: boolean
}) {
  const { playing } = useSnapshot(control.state$)

  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={playing ? control.pause : control.play}
    >
      {playing ? 'Pause' : 'Play'}
    </button>
  )
}

function Playhead({
  control,
  className,
  label,
  disabled,
}: {
  className?: string
  control: ReturnType<typeof useProgressEditor>
  label: string
  disabled?: boolean
}) {
  const { value } = useSnapshot(control.state$)

  return (
    <Slider
      className={className}
      label={label}
      showValue
      format={{ style: 'percent' }}
      min={0}
      max={1}
      step={0.001}
      value={value}
      disabled={disabled}
      onValueChange={control.seek}
    />
  )
}

/** A percentage slider with timed playback. */
export function ProgressEditor(props: ProgressEditorProps) {
  const control = useProgressEditor(props)

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <Transport
        className={props.classNames?.transport}
        control={control}
        disabled={props.disabled}
      />
      <Playhead
        className={props.classNames?.slider}
        control={control}
        label={props.label}
        disabled={props.disabled}
      />
    </div>
  )
}

/** Inclusive seed bounds. */
export type SeedInputProps = NumericOptions & {
  /** Additional classes for individual parts. */
  classNames?: Partial<Record<'root' | 'row' | 'scrub' | 'input' | 'roll', string>>

  /** Lowest integer, default zero. */
  min?: number
  /** Highest integer, default 999999. */
  max?: number
}

/** Rolls a different integer when the range has multiple choices. */
export function useSeedInput(props: SeedInputProps) {
  const min = Math.ceil(props.min ?? 0),
    max = Math.floor(props.max ?? 999999)

  const stepper = useStepper({ ...props, min, max, step: 1 })
  const canRoll = !props.disabled && max > min
  function roll() {
    if (!canRoll) {
      return
    }

    const n = min + Math.floor(Math.random() * (max - min))

    stepper.setValue(n >= stepper.value ? n + 1 : n)
  }

  return { ...stepper, canRoll, roll }
}

/** A directly editable integer with a randomize button. */
export function SeedInput(props: SeedInputProps) {
  const seed = useSeedInput(props)

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <div className={cx(styles.designRow, props.classNames?.row)}>
        <CoordinateField
          className={props.classNames?.input}
          label={
            <span className={props.classNames?.scrub} ref={seed.ref}>
              {props.label}
            </span>
          }
          value={seed.value}
          disabled={props.disabled}
          commit={seed.setValue}
        />
        <button
          type="button"
          disabled={!seed.canRoll}
          className={props.classNames?.roll}
          onClick={seed.roll}
        >
          Roll
        </button>
      </div>
    </div>
  )
}

/** Read-only sampling settings. */
export type MonitorProps = {
  /** Additional classes for individual parts. */
  classNames?: Partial<Record<'root' | 'label' | 'readout' | 'graph' | 'line', string>>

  /** Visible metric name. */
  label: string
  /** Read the latest finite number. */
  read: () => number
  /** Set false while hidden to stop polling. */
  active?: boolean
  /** Milliseconds between samples, default 50 and minimum 16. */
  interval?: number
  /** Lower chart bound. */
  min?: number
  /** Upper chart bound. */
  max?: number
  /** Digits after the decimal point. */
  decimals?: number
  /** Suffix for the readout. */
  unit?: string
  /** Root class. */
  className?: string
}

/** Retains up to sixty finite readings and derives a normalized sparkline. */
export function useMonitor({
  read,
  active = true,
  interval = 50,
  min,
  max,
  decimals = 2,
  unit: suffix = '',
}: MonitorProps) {
  const latest = useRef(read)

  useLayoutEffect(() => {
    latest.current = read
  }, [read])

  const [samples, set] = useState<number[]>([])

  useEffect(() => {
    if (!active) {
      return
    }

    function sample() {
      const n = latest.current()

      if (Number.isFinite(n)) {
        set((previous) => [...previous.slice(-59), n])
      }
    }

    sample()

    const timer = setInterval(sample, Math.max(16, interval))

    return () => clearInterval(timer)
  }, [active, interval])

  const low = min ?? Math.min(...samples),
    high = max ?? Math.max(...samples)

  const value = samples.at(-1)
  const points = samples.map((n, i) => [
    i + 60 - samples.length,
    high > low ? 40 * (1 - unit((n - low) / (high - low))) : 20,
  ])

  return {
    samples,
    value,
    text:
      value === undefined ? 'Waiting' : value.toFixed(Math.max(0, Math.min(20, decimals))) + suffix,
    path: points.length ? 'M' + points.join(' L') : '',
  }
}

/** A live numeric readout and rolling sparkline. */
export function Monitor(props: MonitorProps) {
  const monitor = useMonitor(props)

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <span className={props.classNames?.label}>{props.label}</span>{' '}
      <span className={props.classNames?.readout}>{monitor.text}</span>
      <svg
        className={props.classNames?.graph}
        width="100%"
        height={48}
        viewBox="0 -2 59 44"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          className={props.classNames?.line}
          d={monitor.path}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
        />
      </svg>
    </div>
  )
}
