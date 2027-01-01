import { Rounded } from 'onyxia/polish/corners.js'
import { type ReactNode, useRef, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { CoordinateField } from 'onyxia/controls/coordinate-field.js'
import {
  type CubicBezier,
  formatCubicBezier,
  cubicBezier,
  sameCubicBezier,
} from 'onyxia/internal/easing-value.js'

import { useXYPad } from 'onyxia/controls/xy-pad.js'
import type { XYPoint } from 'onyxia/internal/xy-value.js'

const presets = [
  { name: 'Ease', value: [0.25, 0.1, 0.25, 1] },
  { name: 'Linear', value: [0, 0, 1, 1] },
  { name: 'Ease in', value: [0.42, 0, 1, 1] },
  { name: 'Ease out', value: [0, 0, 0.58, 1] },
  { name: 'Ease in out', value: [0.42, 0, 0.58, 1] },
] as const

const xAxis = { min: 0, max: 1, step: 0.01 }
const yAxis = { min: 0, max: 1, step: 0.005 }

/** Controlled or uncontrolled cubic Bézier editing and drag preview. */
export type EasingEditorOptions = {
  /** Accessible name of the editor. */
  label: string
  /** Controlled curve in CSS coordinate order. */
  value?: CubicBezier
  /** Initial uncontrolled curve. Defaults to CSS ease. */
  defaultValue?: CubicBezier
  /** Prevents edits to the curve. */
  disabled?: boolean
  /** Receives the complete curve after an edit is committed. */
  onValueChange?: (curve: CubicBezier) => void
  /** Receives a temporary curve during a drag and undefined when it finishes or cancels. */
  onPreview?: (curve: CubicBezier | undefined) => void
}

/** Provides a curve, graph bindings, and a commit function for caller-owned easing editors. */
export function useEasingEditor({
  label,
  value,
  defaultValue = presets[0].value,
  disabled,
  onValueChange,
  onPreview,
}: EasingEditorOptions) {
  const graphRef = useRef<HTMLDivElement | null>(null)
  const activeHandle = useRef<0 | 2 | undefined>(undefined)
  const [inner, setInner] = useState(defaultValue)
  const [preview, setPreview] = useState<CubicBezier>()
  const current = value ?? inner
  const curve = preview ?? current
  const min = Math.min(-0.5, current[1], current[3])
  const max = Math.max(1.5, current[1], current[3])
  // Normalize before subtracting so the graph can show any finite CSS Y coordinates.
  const scale = Math.max(Math.abs(min), Math.abs(max))
  const range = max / scale - min / scale

  function graphY(y: number) {
    return (max / scale - y / scale) / range
  }

  function fromGraph(point: XYPoint): XYPoint {
    return {
      x: point.x,
      y: Number((max * (1 - point.y) + min * point.y).toPrecision(12)),
    }
  }

  function commit(next: CubicBezier) {
    if (
      disabled ||
      activeHandle.current !== undefined ||
      !cubicBezier.allows(next) ||
      sameCubicBezier(next, current)
    ) {
      return
    }

    if (value === undefined) {
      setInner(next)
    }

    onValueChange?.(next)
  }

  function begin(handle: 0 | 2) {
    if (activeHandle.current !== undefined) {
      return false
    }

    activeHandle.current = handle
    return true
  }

  function reportPreview(handle: 0 | 2, point: XYPoint | undefined) {
    if (activeHandle.current !== handle) {
      return
    }

    if (!point) {
      activeHandle.current = undefined
    }

    const next = point && withPoint(handle, point)

    setPreview(next)
    onPreview?.(next)
  }

  function withPoint(handle: 0 | 2, point: XYPoint): CubicBezier {
    const { x, y: sampledY } = fromGraph(point)
    const y = point.y === graphY(current[handle + 1]) ? current[handle + 1] : sampledY

    return handle === 0 ? [x, y, current[2], current[3]] : [current[0], current[1], x, y]
  }

  const first = useXYPad(
    {
      label: `${label}, first handle`,
      value: { x: current[0], y: graphY(current[1]) },
      xAxis,
      yAxis,
      disabled,
      onValueChange: (point) => commit(withPoint(0, point)),
      onPreview: (point) => reportPreview(0, point),
    },
    { ref: graphRef, begin: () => begin(0) },
  )

  const second = useXYPad(
    {
      label: `${label}, second handle`,
      value: { x: current[2], y: graphY(current[3]) },
      xAxis,
      yAxis,
      disabled,
      onValueChange: (point) => commit(withPoint(2, point)),
      onPreview: (point) => reportPreview(2, point),
    },
    { ref: graphRef, begin: () => begin(2) },
  )

  const [playback, setPlayback] = useState<{ curve: CubicBezier; id: number }>()
  function replay() {
    setPlayback((previous) => ({ id: (previous?.id ?? 0) + 1, curve }))
  }

  return {
    playback,
    replay,
    current,
    curve,
    graphRef,
    graphY,
    firstHandleProps: first.surfaceProps,
    secondHandleProps: second.surfaceProps,
    commit,
  }
}

/** Display options for the curve editor and its motion preview. */
export type EasingEditorProps = EasingEditorOptions & {
  /** Extra class on the editor. */
  className?: string
  /** Replace the replay button. Use the supplied accessible name and invoke replay on activation. */
  renderReplay?: (label: string, replay: () => void) => ReactNode
  /** Duration in milliseconds for the replay sample. Defaults to 450 ms. */
  durationMs?: number
  /** Replace the preset selector. The value is "Custom curve" when no preset matches. */
  renderPreset?: (field: {
    /** Accessible label for the selector. */
    label: string
    /** Available preset names. */
    options: readonly string[]
    /** Current preset name or "Custom curve". */
    value: string
    /** Whether the selector should prevent edits. */
    disabled: boolean
    /** Commit the curve for a preset name. */
    onChange(name: string): void
  }) => ReactNode
}

const coordinateLabels = ['X1', 'Y1', 'X2', 'Y2'] as const

/** Edit, preset, and replay a CSS cubic Bézier curve. */
export function EasingEditor({
  className,
  durationMs = 450,
  renderPreset,
  renderReplay,
  ...options
}: EasingEditorProps) {
  const {
    playback,
    replay,
    current,
    curve,
    graphRef,
    graphY,
    firstHandleProps,
    secondHandleProps,
    commit,
  } = useEasingEditor(options)

  const y1 = graphY(curve[1])
  const y2 = graphY(curve[3])
  const start = graphY(0)
  const end = graphY(1)
  const overlap = Math.abs(curve[0] - curve[2]) < 0.06 && Math.abs(y1 - y2) < 0.08

  const preset = presets.find(({ value }) => sameCubicBezier(value, current))
  const presetLabel = `${options.label} preset`

  function selectPreset(name: string) {
    const next = presets.find((item) => item.name === name)

    if (next) {
      commit(next.value)
    }
  }

  const duration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 450

  return (
    <fieldset className={cx(styles.easingEditor, className)} aria-label={options.label}>
      <Rounded.div className={styles.motionGraph} ref={graphRef}>
        <svg
          aria-hidden="true"
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <path className={styles.motionGuide} d={`M0 ${start * 100} H100 M0 ${end * 100} H100`} />
          <path
            className={styles.motionGuide}
            d={`M0 ${start * 100} L${curve[0] * 100} ${y1 * 100} M100 ${end * 100} L${curve[2] * 100} ${y2 * 100}`}
          />
          <path
            className={styles.motionCurve}
            d={`M0 ${start * 100} C${curve[0] * 100} ${y1 * 100} ${curve[2] * 100} ${y2 * 100} 100 ${end * 100}`}
          />
        </svg>
        <button
          {...firstHandleProps}
          className={styles.easingHandle}
          style={{
            ...firstHandleProps.style,
            left: `${curve[0] * 100}%`,
            top: `${y1 * 100}%`,
            marginLeft: overlap ? -9 : 0,
          }}
        >
          1
        </button>
        <button
          {...secondHandleProps}
          className={styles.easingHandle}
          style={{
            ...secondHandleProps.style,
            left: `${curve[2] * 100}%`,
            top: `${y2 * 100}%`,
            marginLeft: overlap ? 9 : 0,
          }}
        >
          2
        </button>
      </Rounded.div>
      <div className={styles.easingCoordinates}>
        {coordinateLabels.map((label, index) => (
          <CoordinateField
            key={label}
            label={label}
            min={index % 2 === 0 ? 0 : undefined}
            max={index % 2 === 0 ? 1 : undefined}
            className={styles.motionField}
            value={curve[index]}
            disabled={options.disabled}
            commit={(coordinate) => {
              const next: [number, number, number, number] = [...current]

              next[index] = coordinate
              commit(next)
            }}
          />
        ))}
      </div>
      <div className={styles.motionToolbar}>
        {renderPreset ? (
          renderPreset({
            label: presetLabel,
            value: preset?.name ?? 'Custom curve',
            disabled: !!options.disabled,
            options: presets.map(({ name }) => name),
            onChange: selectPreset,
          })
        ) : (
          <Rounded.select
            className={cx(styles.box, styles.motionPreset)}
            aria-label={presetLabel}
            value={preset?.name ?? ''}
            disabled={options.disabled}
            onChange={(event) => selectPreset(event.currentTarget.value)}
          >
            <option value="" disabled>
              Custom curve
            </option>
            {presets.map(({ name }) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Rounded.select>
        )}
        {renderReplay ? (
          renderReplay(`Replay ${options.label}`, replay)
        ) : (
          <Rounded.button
            type="button"
            className={cx(styles.box, styles.motionReplay)}
            aria-label={`Replay ${options.label}`}
            onClick={replay}
          >
            Replay
          </Rounded.button>
        )}
      </div>
      <div className={styles.motionTrack} aria-hidden="true">
        <span
          key={playback?.id}
          className={cx(styles.motionSample, playback && styles.easingPlaying)}
          style={
            playback && {
              animationDuration: `${duration}ms`,
              animationTimingFunction: formatCubicBezier(playback.curve),
            }
          }
        />
      </div>
    </fieldset>
  )
}
