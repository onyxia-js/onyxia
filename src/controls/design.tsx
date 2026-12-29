import { Rounded } from 'onyxia/polish/corners.js'
import { cx } from 'onyxia/cx/index.js'
import { parseGradient } from 'onyxia/controls/gradient.js'
import { TextInput } from 'onyxia/controls/editors.js'
import { useCallback, useState, useRef, useLayoutEffect } from 'react'
import { Gestures, useGesture, type GestureEvent } from 'one/gestures'
import { proxy, readonly, useSnapshot, type Snapshot } from 'onyxia/valtio/index.js'
import { CoordinateField } from 'onyxia/controls/coordinate-field.js'
import { ColorPicker } from 'onyxia/controls/color-picker.js'
import { Slider } from 'onyxia/controls/widgets.js'
import styles from './controls.module.css'

type DesignOptions<T> = {
  /** Accessible control name. */
  label: string
  /** Controlled value. */
  value?: T
  /** Initial uncontrolled value. */
  defaultValue?: T
  /** Reports edits. */
  onValueChange?: (value: T) => void
  /** Prevents edits. */
  disabled?: boolean
  /** Root class. */
  className?: string
}

function useSingle<T>(options: DesignOptions<T>, fallback: T) {
  const [inner, set] = useState(options.defaultValue ?? fallback)
  const value = options.value ?? inner
  function change(next: T) {
    if (options.disabled || Object.is(value, next)) {
      return
    }

    if (options.value === undefined) {
      set(() => next)
    }

    options.onValueChange?.(next)
  }

  return { value, change }
}

function snap(n: number, min: number, max: number, step: number) {
  return Math.min(
    max,
    Math.max(min, Number((min + Math.round((n - min) / step) * step).toFixed(10))),
  )
}

/** Horizontal drag bindings. Each four pixels moves one step from the starting value. */
export function useNumberScrub({
  value,
  step = 1,
  disabled,
  onValueChange,
}: {
  /** Current number. */
  value: number
  /** Amount per increment. */
  step?: number
  /** Disables dragging. */
  disabled?: boolean
  /** Receives the proposed number. */
  onValueChange: (value: number) => void
}) {
  const start = useRef(0)

  return useGesture(
    disabled
      ? undefined
      : Gestures.pan({
          minDist: 3,
          maxPointers: 1,
          onStart() {
            start.current = value
          },
          onChange(event) {
            onValueChange(start.current + Math.round(event.translation.x / 4) * step)
          },
          onFinalize(_, success) {
            if (!success) {
              onValueChange(start.current)
            }
          },
        }),
  )
}

/** Bounded integer input settings. */
export type StepperProps = DesignOptions<number> & {
  /** Additional classes for individual parts. */
  classNames?: Partial<
    Record<'root' | 'row' | 'decrement' | 'increment' | 'scrub' | 'input', string>
  >

  /** Lower bound, default zero. */
  min?: number
  /** Upper bound, default ten. */
  max?: number
  /** Positive integer increment. */
  step?: number
}

/** Provides bounded integer edits and drag bindings. */
export function useStepper(options: StepperProps) {
  const min = Math.ceil(options.min ?? 0),
    upper = Math.max(min, Math.floor(options.max ?? 10)),
    step = Math.max(1, Math.round(options.step ?? 1)),
    max = min + Math.floor((upper - min) / step) * step

  const current = useSingle(options, min)
  const normalize = (n: number) => snap(n, min, max, step)
  const value = normalize(current.value)
  function setValue(n: number) {
    if (Number.isFinite(n)) {
      current.change(normalize(n))
    }
  }

  const ref = useNumberScrub({ value, step, disabled: options.disabled, onValueChange: setValue })

  return {
    value,
    ref,
    setValue,
    increment: () => setValue(value + step),
    decrement: () => setValue(value - step),
    canIncrement: !options.disabled && value < max,
    canDecrement: !options.disabled && value > min,
  }
}

/** An integer editor with buttons and a draggable label. */
export function Stepper(props: StepperProps) {
  const control = useStepper(props)

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <div className={cx(styles.designRow, props.classNames?.row)}>
        <button
          type="button"
          disabled={!control.canDecrement}
          className={props.classNames?.decrement}
          onClick={control.decrement}
        >
          Decrease
        </button>
        <CoordinateField
          className={props.classNames?.input}
          label={
            <span className={props.classNames?.scrub} ref={control.ref}>
              {props.label}
            </span>
          }
          value={control.value}
          disabled={props.disabled}
          commit={control.setValue}
        />
        <button
          type="button"
          disabled={!control.canIncrement}
          className={props.classNames?.increment}
          onClick={control.increment}
        >
          Increase
        </button>
      </div>
    </div>
  )
}

/** Degree editor settings. */
export type AngleInputProps = DesignOptions<number> & {
  /** Additional classes for individual parts. */
  classNames?: Partial<Record<'root' | 'row' | 'dial' | 'needle' | 'scrub' | 'input', string>>

  /** Positive angular increment in degrees. */
  step?: number
}

/** Provides clockwise dial, keyboard and numeric scrubbing bindings. */
export function useAngleInput(options: AngleInputProps) {
  const step = options.step && options.step > 0 ? options.step : 1
  const current = useSingle(options, 0)
  const wrap = (n: number) => ((n % 360) + 360) % 360
  const value = wrap(current.value)
  function setValue(n: number, increment = step) {
    if (Number.isFinite(n)) {
      current.change(wrap(Math.round(n / increment) * increment))
    }
  }

  const dial = useRef<HTMLButtonElement | null>(null)
  const shift = useRef(false)
  function turn(e: GestureEvent) {
    const box = dial.current?.getBoundingClientRect()

    if (!box) {
      return
    }

    const x = e.windowX - box.left - box.width / 2,
      y = e.windowY - box.top - box.height / 2

    if (x || y) {
      setValue((Math.atan2(x, -y) * 180) / Math.PI, shift.current ? 15 : step)
    }
  }

  const bind = useGesture(
    options.disabled
      ? undefined
      : Gestures.exclusive(
          Gestures.pan({ minDist: 2, onStart: turn, onChange: turn }),
          Gestures.tap({
            onEnd(e, ok) {
              if (ok) {
                turn(e)
              }
            },
          }),
        ),
  )

  const scrubRef = useNumberScrub({
    value,
    step,
    disabled: options.disabled,
    onValueChange: setValue,
  })

  const dialProps = {
    ref: useCallback(
      (node: HTMLButtonElement | null) => {
        dial.current = node
        return bind(node)
      },
      [bind],
    ),
    disabled: options.disabled,
    'aria-label': options.label,
    role: 'slider' as const,
    'aria-valuemin': 0,
    'aria-valuemax': 360,
    'aria-valuenow': value,
    onPointerDown: (e: { shiftKey: boolean }) => {
      shift.current = e.shiftKey
    },
    onKeyDown: (e: { key: string; shiftKey: boolean; preventDefault(): void }) => {
      shift.current = e.shiftKey

      const direction = ['ArrowUp', 'ArrowRight'].includes(e.key)
        ? 1
        : ['ArrowDown', 'ArrowLeft'].includes(e.key)
          ? -1
          : 0

      if (direction) {
        e.preventDefault()

        const amount = e.shiftKey ? 15 : step

        setValue(value + direction * amount, amount)
      }
    },
    onKeyUp: () => {
      shift.current = false
    },
  }

  return { value, setValue, dialProps, scrubRef }
}

/** A wrapping degree dial with direct entry. */
export function AngleInput(props: AngleInputProps) {
  const a = useAngleInput(props)

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <div className={cx(styles.designRow, props.classNames?.row)}>
        <button
          type="button"
          {...a.dialProps}
          className={cx(styles.angleDial, props.classNames?.dial)}
          style={{ transform: 'rotate(' + a.value + 'deg)' }}
        >
          <span className={cx(styles.angleNeedle, props.classNames?.needle)} />
        </button>
        <span className={props.classNames?.scrub} ref={a.scrubRef}>
          Degrees
        </span>
        <CoordinateField
          className={props.classNames?.input}
          label={props.label}
          disabled={props.disabled}
          value={a.value}
          commit={a.setValue}
        />
      </div>
    </div>
  )
}

const anchors = [
  'top left',
  'top',
  'top right',
  'left',
  'center',
  'right',
  'bottom left',
  'bottom',
  'bottom right',
] as const

/** A CSS position on the nine-point grid. */
export type Anchor = (typeof anchors)[number]
/** Position selection settings. */
export type AnchorPickerProps = DesignOptions<Anchor> & {
  /** Additional classes for individual parts. */
  classNames?: Partial<Record<'root' | 'label' | 'grid' | 'point', string>>
}

/** Provides drag preview and button bindings for nine discrete positions. */
export function useAnchorPicker(options: AnchorPickerProps) {
  const current = useSingle<Anchor>(options, 'center')
  const grid = useRef<HTMLDivElement | null>(null)
  const cancelled = useRef(false)
  const [preview, setPreview] = useState<Anchor>()
  function sample(e: GestureEvent) {
    const box = grid.current?.getBoundingClientRect()

    if (!box?.width || !box.height) {
      return
    }

    const cell = (v: number) => Math.min(2, Math.max(0, Math.floor(v * 3)))

    return anchors[
      cell((e.windowY - box.top) / box.height) * 3 + cell((e.windowX - box.left) / box.width)
    ]
  }

  const bind = useGesture(
    options.disabled
      ? undefined
      : Gestures.pan({
          minDist: 3,
          onStart(e) {
            cancelled.current = false
            setPreview(sample(e))
          },
          onChange(e) {
            if (!cancelled.current) {
              setPreview(sample(e))
            }
          },
          onFinalize(e, ok) {
            setPreview(undefined)

            const next = sample(e)

            if (ok && !cancelled.current && next) {
              current.change(next)
            }
          },
        }),
  )

  const value = preview ?? current.value

  return {
    value,
    anchors,
    setValue: current.change,
    gridProps: {
      ref: useCallback(
        (node: HTMLDivElement | null) => {
          grid.current = node
          return bind(node)
        },
        [bind],
      ),
      'aria-label': options.label,
      role: 'group' as const,
      onKeyDown: (e: { key: string }) => {
        if (e.key === 'Escape') {
          cancelled.current = true
          setPreview(undefined)
        }
      },
    },
    getPointProps: (point: Anchor) => ({
      'aria-label': point,
      'aria-pressed': value === point,
      disabled: options.disabled,
      onClick: () => current.change(point),
    }),
  }
}

/** Selects a CSS position by clicking or dragging. */
export function AnchorPicker(props: AnchorPickerProps) {
  const a = useAnchorPicker(props)

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <span className={props.classNames?.label}>{props.label}</span>
      <div {...a.gridProps} className={cx(styles.anchorGrid, props.classNames?.grid)}>
        {a.anchors.map((point) => (
          <Rounded.button
            cornerRadius={8}
            type="button"
            key={point}
            {...a.getPointProps(point)}
            className={cx(styles.anchorPoint, props.classNames?.point)}
          />
        ))}
      </div>
    </div>
  )
}

type AxisSetting<T> = T | readonly T[]

/** Two to four coordinates. */
export type Vector =
  | readonly [number, number]
  | readonly [number, number, number]
  | readonly [number, number, number, number]

/** Coordinate bounds and display settings. */
export type VectorInputProps = DesignOptions<Vector> & {
  /** Additional classes for individual parts. */
  classNames?: Partial<
    Record<'root' | 'label' | 'row' | 'axis' | 'scrub' | 'input' | 'link', string>
  >

  /** Initial proportional editing mode. Omit to hide the toggle. */
  linked?: boolean
  /** Per-coordinate names. */
  labels?: readonly string[]
  /** Shared or individual suffixes. */
  unit?: AxisSetting<string>
  /** Minimum per coordinate. */
  min?: AxisSetting<number>
  /** Maximum per coordinate. */
  max?: AxisSetting<number>
  /** Scrub and rounding increments. */
  step?: AxisSetting<number>
}

function axis<T extends string | number>(
  setting: AxisSetting<T> | undefined,
  i: number,
  fallback: T,
): T {
  return (typeof setting === 'object' ? setting[i] : setting) ?? fallback
}

/** Controls linked coordinates. A zero starting axis applies a shared offset. */
export function useVectorInput(props: VectorInputProps) {
  const latest = useRef(props)
  const [model] = useState(() => {
    const state = proxy({
      value: props.value ?? props.defaultValue ?? ([0, 0] as Vector),
      linked: !!props.linked,
    })

    function setAxis(index: number, n: number) {
      const p = latest.current
      const values = state.value
      const old = values[index]

      if (p.disabled || old === undefined || !Number.isFinite(n)) {
        return
      }

      function limit(v: number, i: number) {
        const step = axis(p.step, i, 0.01)

        return snap(v, axis(p.min, i, -1000000), axis(p.max, i, 1000000), step > 0 ? step : 0.01)
      }

      const target = limit(n, index)

      if (target === old) {
        return
      }

      const next = values.map((v, i) =>
        i === index
          ? target
          : !state.linked
            ? v
            : limit(old === 0 ? v + target : (v * target) / old, i),
      ) as unknown as Vector

      if (!p.value) {
        state.value = next
      }

      p.onValueChange?.(next)
    }

    function toggleLinked() {
      if (!latest.current.disabled) {
        state.linked = !state.linked
      }
    }

    return { state, controller: { state$: readonly(state), setAxis, toggleLinked } }
  })

  useLayoutEffect(() => {
    latest.current = props
    if (props.value) {
      model.state.value = props.value
    }
  }, [props, model])

  return model.controller
}

function AxisField({
  classNames,
  label,
  value,
  step,
  disabled,
  commit,
}: {
  classNames?: VectorInputProps['classNames']
  label: string
  value: number
  step: number
  disabled?: boolean
  commit: (n: number) => void
}) {
  const ref = useNumberScrub({ value, step, disabled, onValueChange: commit })

  return (
    <div className={classNames?.axis}>
      <CoordinateField
        className={classNames?.input}
        label={
          <span className={classNames?.scrub} ref={ref}>
            {label}
          </span>
        }
        value={value}
        disabled={disabled}
        commit={commit}
      />
    </div>
  )
}

/** Numeric tuple fields with draggable labels and optional linking. */
export function VectorInput(props: VectorInputProps) {
  const control = useVectorInput(props)
  const state = useSnapshot(control.state$)

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <span className={props.classNames?.label}>{props.label}</span>
      <div className={cx(styles.designRow, props.classNames?.row)}>
        {state.value.map((value, i) => (
          <AxisField
            classNames={props.classNames}
            key={i}
            label={(props.labels?.[i] ?? 'XYZW'[i]) + axis(props.unit, i, '')}
            value={value}
            step={axis(props.step, i, 0.01)}
            disabled={props.disabled}
            commit={(n) => control.setAxis(i, n)}
          />
        ))}
        {props.linked !== undefined && (
          <button
            type="button"
            disabled={props.disabled}
            aria-pressed={state.linked}
            className={props.classNames?.link}
            onClick={control.toggleLinked}
          >
            {state.linked ? 'Unlink' : 'Link'}
          </button>
        )}
      </div>
    </div>
  )
}

/** A gradient with percentage positions and clockwise degrees. */
export type Gradient = {
  /** CSS gradient family. */
  kind: 'linear' | 'radial' | 'conic'
  /** Radial shape. Defaults to circle for structured values. */
  shape?: 'circle' | 'ellipse'
  /** Direction or starting angle. */
  angle: number
  /** Horizontal and vertical percentages. */
  center: readonly [number, number]
  /** At least two stops ordered by position. */
  stops: readonly GradientStop[]
}

/** A color at a percentage along a ramp. */
export type GradientStop = {
  /** CSS color with optional alpha. */
  color: string
  /** Offset from zero to 100. */
  position: number
}

/** Gradient editor settings. */
export type GradientPickerProps = DesignOptions<Gradient> & {
  /** Additional classes for individual parts. */
  classNames?: Partial<
    Record<
      | 'root'
      | 'label'
      | 'cssInput'
      | 'preview'
      | 'kinds'
      | 'kind'
      | 'ramp'
      | 'handle'
      | 'angle'
      | 'center'
      | 'stops'
      | 'stop'
      | 'add'
      | 'remove'
      | 'position'
      | 'color',
      string
    >
  >
}

const initialGradient: Gradient = {
  kind: 'linear',
  angle: 90,
  center: [50, 50],
  stops: [
    { color: '#334488', position: 0 },
    { color: '#ffaa88', position: 100 },
  ],
}

/** Formats a gradient for a CSS background. */
export function formatGradient(g: Gradient) {
  const center = 'at ' + g.center[0] + '% ' + g.center[1] + '%'
  const direction =
    g.kind === 'linear'
      ? g.angle + 'deg'
      : g.kind === 'radial'
        ? (g.shape ?? 'circle') + ' ' + center
        : 'from ' + g.angle + 'deg ' + center

  return (
    g.kind +
    '-gradient(' +
    direction +
    ', ' +
    g.stops.map((s) => s.color + ' ' + s.position + '%').join(', ') +
    ')'
  )
}

/** Manages gradient geometry and keeps selection with a stop as it crosses others. */
export function useGradientPicker(props: GradientPickerProps) {
  const latest = useRef(props)
  const [model] = useState(() => {
    const state = proxy({
      value: props.value ?? props.defaultValue ?? initialGradient,
      selected: 0,
      draft: undefined as string | undefined,
    })

    function update(
      change: Partial<Omit<Gradient, 'stops'>>,
      stops = state.value.stops,
      selected = state.selected,
    ) {
      const p = latest.current

      if (p.disabled) {
        return
      }

      const next: Gradient = {
        ...state.value,
        ...change,
        center: [...(change.center ?? state.value.center)],
        stops: stops.map((s) => ({ ...s })),
      }

      state.draft = undefined
      state.selected = selected
      if (!p.value) {
        state.value = next
      }

      p.onValueChange?.(next)
    }

    function select(i: number) {
      if (!latest.current.disabled && state.value.stops[i]) {
        state.selected = i
      }
    }

    function editStop(change: Partial<GradientStop>, insert = false) {
      const stops = [...state.value.stops]
      const stop = { ...stops[state.selected], ...change }

      if (!Number.isFinite(stop.position)) {
        return
      }

      stop.position = Math.min(100, Math.max(0, stop.position))
      if (insert) {
        stops.push(stop)
      } else {
        stops[state.selected] = stop
      }

      stops.sort((a, b) => a.position - b.position)
      update({}, stops, stops.indexOf(stop))
    }

    function removeStop() {
      const stops = state.value.stops.filter((_, i) => i !== state.selected)

      if (stops.length >= 2) {
        update({}, stops, Math.min(state.selected, stops.length - 1))
      }
    }

    let pointer: number | undefined
    function position(e: React.PointerEvent<HTMLDivElement>) {
      const box = e.currentTarget.getBoundingClientRect()

      return Math.round((100 * (e.clientX - box.left)) / (box.width || 1))
    }

    function paste(css: string) {
      const next = parseGradient(css)

      if (!next || latest.current.disabled) {
        return false
      }

      update(next, next.stops, 0)
      return true
    }

    const rampProps = {
      onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
        if (latest.current.disabled || e.button !== 0) {
          return
        }

        const n = position(e)
        const tolerance = (9 * 100) / (e.currentTarget.getBoundingClientRect().width || 1)
        const i = state.value.stops.findIndex((s) => Math.abs(n - s.position) <= tolerance)

        if (i < 0) {
          editStop({ position: n }, true)
        } else {
          select(i)
        }

        pointer = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
      },
      onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
        if (pointer === e.pointerId) {
          editStop({ position: position(e) })
        }
      },
      onPointerUp() {
        pointer = undefined
      },
      onPointerCancel() {
        pointer = undefined
      },
      onLostPointerCapture() {
        pointer = undefined
      },
    }

    function editCss(css: string) {
      if (!latest.current.disabled && !paste(css)) {
        state.draft = css
      }
    }

    function cancelCss() {
      state.draft = undefined
    }

    function getCssProps(snapshot: Snapshot<typeof state>) {
      return {
        value: snapshot.draft ?? formatGradient(snapshot.value),
        error: snapshot.draft !== undefined ? 'Enter a supported CSS gradient.' : undefined,
        onValueChange: editCss,
        onKeyDown: (e: { key: string }) => {
          if (e.key === 'Escape') {
            cancelCss()
          }
        },
      }
    }

    function getStopProps(snapshot: Snapshot<typeof state>, index: number) {
      return {
        'aria-pressed': snapshot.selected === index,
        onClick: () => select(index),
        onKeyDown(e: { key: string; preventDefault(): void }) {
          if (latest.current.disabled) {
            return
          }

          const stop = state.value.stops[index]

          if (!stop || !['Delete', 'ArrowRight', 'ArrowLeft'].includes(e.key)) {
            return
          }

          e.preventDefault()
          select(index)
          if (e.key === 'Delete') {
            removeStop()
          } else {
            editStop({ position: stop.position + (e.key === 'ArrowLeft' ? -1 : 1) })
          }
        },
      }
    }

    return {
      state,
      controller: {
        state$: readonly(state),
        paste,
        editCss,
        cancelCss,
        getCssProps,
        getStopProps,
        rampProps,
        select,
        setGeometry: (change: Partial<Omit<Gradient, 'stops'>>) => update(change),
        setStop: (change: Partial<GradientStop>) => editStop(change),
        addStop: (position: number) => editStop({ position }, true),
        removeStop,
      },
    }
  })

  useLayoutEffect(() => {
    latest.current = props
    if (props.value) {
      model.state.value = props.value
      model.state.selected = Math.min(model.state.selected, props.value.stops.length - 1)
    }
  }, [props, model])

  return model.controller
}

/** Edits gradient geometry, stop positions, colors and opacity. */
export function GradientPicker(props: GradientPickerProps) {
  const control = useGradientPicker(props)
  const state = useSnapshot(control.state$)
  const { selected, value } = state
  const stop = value.stops[selected]
  const disabled = props.disabled

  return (
    <div className={cx(props.className, props.classNames?.root)}>
      <span className={props.classNames?.label}>{props.label}</span>
      <TextInput
        className={props.classNames?.cssInput}
        label="CSS gradient"
        disabled={disabled}
        {...control.getCssProps(state)}
      />
      <Rounded.div
        cornerRadius={8}
        className={cx(styles.gradientPreview, props.classNames?.preview)}
        style={{ background: formatGradient(value) }}
      />
      <div className={cx(styles.designRow, props.classNames?.kinds)}>
        {(['linear', 'radial', 'conic'] as const).map((kind) => (
          <button
            type="button"
            key={kind}
            className={props.classNames?.kind}
            disabled={disabled}
            aria-pressed={kind === value.kind}
            onClick={() => control.setGeometry({ kind })}
          >
            {kind}
          </button>
        ))}
      </div>
      <div
        {...control.rampProps}
        className={cx(styles.stopRamp, props.classNames?.ramp)}
        style={{ background: formatGradient({ ...value, kind: 'linear', angle: 90 }) }}
      >
        {value.stops.map((s, i) => (
          <Rounded.span
            key={i}
            className={cx(styles.stopHandle, props.classNames?.handle)}
            style={{
              left: s.position + '%',
              background: s.color,
              borderColor: i === selected ? 'black' : 'white',
            }}
          />
        ))}
      </div>
      {value.kind !== 'radial' && (
        <AngleInput
          className={props.classNames?.angle}
          label="Angle"
          disabled={disabled}
          value={value.angle}
          onValueChange={(angle) => control.setGeometry({ angle })}
        />
      )}
      {value.kind !== 'linear' && (
        <VectorInput
          className={props.classNames?.center}
          label="Center"
          disabled={disabled}
          value={value.center}
          min={0}
          max={100}
          unit="%"
          step={1}
          onValueChange={([x, y]) => control.setGeometry({ center: [x, y] })}
        />
      )}
      <div className={cx(styles.designRow, props.classNames?.stops)}>
        {value.stops.map((s, i) => (
          <button
            type="button"
            key={i}
            disabled={disabled}
            className={props.classNames?.stop}
            {...control.getStopProps(state, i)}
          >
            Stop {i + 1} ({s.position}%)
          </button>
        ))}
        <button
          type="button"
          disabled={disabled}
          className={props.classNames?.add}
          onClick={() => control.addStop(50)}
        >
          Add stop
        </button>
        <button
          type="button"
          disabled={disabled || value.stops.length <= 2}
          className={props.classNames?.remove}
          onClick={control.removeStop}
        >
          Remove stop
        </button>
      </div>
      {stop && (
        <>
          <Slider
            className={props.classNames?.position}
            label="Stop position"
            showValue
            disabled={disabled}
            min={0}
            max={100}
            value={stop.position}
            onValueChange={(position) => control.setStop({ position })}
          />
          <ColorPicker
            className={props.classNames?.color}
            label="Stop color"
            showAlpha
            disabled={disabled}
            value={stop.color}
            onValueChange={(color) => control.setStop({ color })}
          />
        </>
      )}
    </div>
  )
}
