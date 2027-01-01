import { Rounded } from 'onyxia/polish/corners.js'
import { useReducedMotion } from 'one'
import { useValue, Values } from 'one/values'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { CoordinateField } from 'onyxia/controls/coordinate-field.js'
import { analyzeSpring } from 'onyxia/controls/spring-value.js'
import {
  springParameters,
  type SpringParameters,
  sameSpringParameters,
  springBounds,
} from 'onyxia/internal/spring-value.js'

import { Slider } from 'onyxia/controls/widgets.js'

const defaultSpring: SpringParameters = Object.freeze({
  stiffness: 170,
  damping: 18,
})

const parameters = [
  { key: 'stiffness', label: 'Stiffness' },
  { key: 'damping', label: 'Damping' },
] as const

const linear = [0, 0, 1, 1] as const

/** Controlled or uncontrolled spring parameters and edit callbacks. */
export type SpringEditorOptions = {
  /** Controlled spring parameters. */
  value?: SpringParameters
  /** Initial uncontrolled spring parameters. */
  defaultValue?: SpringParameters
  /** Prevents parameter edits. The motion sample can still be replayed. */
  disabled?: boolean
  /** Receives the complete spring after an edit is committed. */
  onValueChange?: (spring: SpringParameters) => void
  /** Receives the slider preview or undefined when that preview ends. */
  onPreview?: (spring: SpringParameters | undefined) => void
}

/** Provides parameters, measurements, and a replay value for custom spring editors. */
export function useSpringEditor({
  value,
  defaultValue = defaultSpring,
  disabled,
  onValueChange,
  onPreview,
}: SpringEditorOptions) {
  const [inner, setInner] = useState(defaultValue)
  const [preview, setPreview] = useState<SpringParameters>()
  const current = value ?? inner
  const spring = preview ?? current
  const { stiffness, damping } = spring
  const response = useMemo(() => analyzeSpring({ stiffness, damping }), [stiffness, damping])

  const position = useValue(0)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    position.set(0)
    return () => position.stopAnimation()
  }, [position, current.stiffness, current.damping])

  function previewValue(next: SpringParameters | undefined) {
    if (!disabled && (next === undefined || springParameters.allows(next))) {
      position.set(0)
      setPreview(next)
      onPreview?.(next)
    }
  }

  function commit(next: SpringParameters) {
    if (disabled || !springParameters.allows(next)) {
      return
    }

    position.set(0)
    setPreview(undefined)
    onPreview?.(undefined)

    if (sameSpringParameters(next, current)) {
      return
    }

    if (value === undefined) {
      setInner(next)
    }

    onValueChange?.(next)
  }

  function replay(distance = 1) {
    if (!Number.isFinite(distance)) {
      return
    }

    // An immediate set cancels the prior replay before starting the replacement.
    position.set(0)
    if (reducedMotion) {
      position.set(distance)
      return
    }

    void position.setSource(
      Values.timeline(
        response.samples.map(({ at, value }) => ({
          at,
          value: value * distance,
          easing: linear,
        })),
      ),
    )
  }

  return { current, spring, response, position, previewValue, commit, replay }
}

/** Display options for a spring controls panel. */
export type SpringEditorProps = SpringEditorOptions & {
  /** Accessible name of the editor. */
  label: string
  /** Extra CSS class on the editor. */
  className?: string
  /** Replace the replay button. Use the supplied accessible name and invoke replay on activation. */
  renderReplay?: (label: string, replay: () => void) => ReactNode
}

/** Tune stiffness and damping, inspect the response, and replay the motion. */
export function SpringEditor({ className, renderReplay, ...options }: SpringEditorProps) {
  const { current, spring, response, position, previewValue, commit, replay } =
    useSpringEditor(options)

  const track = useRef<HTMLDivElement>(null)
  const peak = 1 + response.overshootPercent / 100
  function replaySample() {
    const width = track.current?.getBoundingClientRect().width ?? 0

    replay(width / peak)
  }

  const target = 100 / peak
  const plotY = (value: number) => 94 - (88 * value) / peak
  const path = response.samples
    .map(({ at, value }, index) => {
      const x = ((at / response.durationMs) * 100).toFixed(2)

      return `${index === 0 ? 'M' : 'L'}${x} ${plotY(value).toFixed(2)}`
    })
    .join(' ')

  const settle =
    response.settlingMs !== null
      ? `${response.settlingMs} ms`
      : spring.damping === 0
        ? 'Does not settle'
        : 'Beyond 8 s'

  return (
    <fieldset className={cx(styles.springEditor, className)} aria-label={options.label}>
      <Rounded.div className={styles.motionGraph}>
        <svg
          aria-hidden="true"
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <path className={styles.motionGuide} d={`M0 ${plotY(1)} H100`} />
          <path className={styles.motionCurve} d={path} />
        </svg>
      </Rounded.div>
      <dl className={styles.springMetrics}>
        <div>
          <dt>Overshoot</dt>
          <dd>{response.overshootPercent.toFixed(1)}%</dd>
        </div>
        <div>
          <dt>Settling (±2%)</dt>
          <dd>{settle}</dd>
        </div>
      </dl>
      {parameters.map(({ key, label }) => {
        const bounds = springBounds[key]

        return (
          <div key={key} className={styles.springParameter}>
            <Slider
              aria-label={`Adjust ${label.toLowerCase()}`}
              value={spring[key]}
              min={bounds.min}
              max={bounds.max}
              step={1}
              disabled={options.disabled}
              onValueChange={(value) => previewValue({ ...current, [key]: value })}
              onValueCommit={(value) => commit({ ...current, [key]: value })}
            />
            <CoordinateField
              label={label}
              value={spring[key]}
              min={bounds.min}
              max={bounds.max}
              className={styles.motionField}
              disabled={options.disabled}
              commit={(value) => commit({ ...current, [key]: value })}
            />
          </div>
        )
      })}
      <div className={styles.motionToolbar}>
        <div className={cx(styles.motionTrack, styles.springTrack)} ref={track} aria-hidden="true">
          <span className={styles.springTarget} style={{ left: `${target}%` }} />
          <span className={styles.motionSample} motion={{ translateX: position }} />
        </div>
        {renderReplay ? (
          renderReplay(`Replay ${options.label}`, replaySample)
        ) : (
          <Rounded.button
            className={cx(styles.box, styles.motionReplay)}
            type="button"
            aria-label={`Replay ${options.label}`}
            onClick={replaySample}
          >
            Replay
          </Rounded.button>
        )}
      </div>
    </fieldset>
  )
}
