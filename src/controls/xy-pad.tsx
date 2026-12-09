import { type GestureEvent, Gestures, useGesture } from 'one/gestures'
import type { JSX } from 'one/jsx'
import { useCallback, useRef, useState } from 'react'
import { cx } from '../cx/index.js'
import styles from './controls.module.css'
import { TextInput } from './editors'
import {
  clampAxis,
  isXYAxis,
  sameXYPoint,
  snapAxis,
  withinAxis,
  type XYAxis,
  type XYPoint,
} from './xy-value'

/** State and change callbacks for a bounded two-axis control. */
export type XYPadOptions = {
  /** Accessible name of the pad. */
  label: string
  /** Bounds and increment for horizontal movement. */
  xAxis: XYAxis
  /** Bounds and increment for vertical movement. Larger Y values are lower on the pad. */
  yAxis: XYAxis
  /** Controlled coordinates. */
  value?: XYPoint
  /** Initial coordinates for an uncontrolled pad. Defaults to the lower bounds. */
  defaultValue?: XYPoint
  /** Prevents editing either axis. */
  disabled?: boolean
  /** Receives a committed point after a tap, drag, arrow key, or coordinate edit. */
  onValueChange?: (point: XYPoint) => void
  /** Receives temporary drag coordinates and undefined when the drag ends or cancels. */
  onPreview?: (point: XYPoint | undefined) => void
}

const arrows = {
  ArrowLeft: ['x', -1],
  ArrowRight: ['x', 1],
  ArrowUp: ['y', -1],
  ArrowDown: ['y', 1],
} as const

/** Provides the effective point, surface bindings, and setter for custom XY pad rendering. */
export function useXYPad({
  label,
  xAxis,
  yAxis,
  value,
  defaultValue,
  disabled,
  onValueChange,
  onPreview,
}: XYPadOptions) {
  const [inner, setInner] = useState(
    defaultValue ?? { x: xAxis.min, y: yAxis.min },
  )

  const [preview, setPreview] = useState<XYPoint>()
  const dragging = useRef(false)
  const surface = useRef<HTMLButtonElement | null>(null)
  const current = value ?? inner
  const inactive = disabled || !isXYAxis(xAxis) || !isXYAxis(yAxis)

  function commit(point: XYPoint) {
    if (
      inactive ||
      !withinAxis(point.x, xAxis) ||
      !withinAxis(point.y, yAxis) ||
      sameXYPoint(current, point)
    ) {
      return
    }

    if (value === undefined) {
      setInner(point)
    }

    onValueChange?.(point)
  }

  function sample(event: GestureEvent) {
    const rect = surface.current?.getBoundingClientRect()

    if (!rect?.width || !rect.height) {
      return
    }

    return {
      x: snapAxis(
        xAxis.min +
          ((event.windowX - rect.left) / rect.width) * (xAxis.max - xAxis.min),
        xAxis,
      ),
      y: snapAxis(
        yAxis.min +
          ((event.windowY - rect.top) / rect.height) * (yAxis.max - yAxis.min),
        yAxis,
      ),
    }
  }

  function previewAt(event: GestureEvent) {
    const point = sample(event)

    setPreview(point)
    onPreview?.(point)
  }

  function endDrag() {
    if (!dragging.current) {
      return false
    }

    dragging.current = false
    setPreview(undefined)
    onPreview?.(undefined)
    return true
  }

  const bindGesture = useGesture(
    inactive
      ? undefined
      : Gestures.exclusive(
          Gestures.pan({
            minDist: 3,
            maxPointers: 1,
            onStart(event) {
              dragging.current = true
              previewAt(event)
            },
            onChange(event) {
              if (dragging.current) {
                previewAt(event)
              }
            },
            onFinalize(event, success) {
              if (endDrag() && success) {
                const point = sample(event)

                if (point) {
                  commit(point)
                }
              }
            },
          }),
          Gestures.tap({
            onEnd(event, success) {
              const point = success && sample(event)

              if (point) {
                commit(point)
              }
            },
          }),
        ),
  )

  const ref = useCallback(
    (element: HTMLButtonElement | null) => {
      surface.current = element

      const cleanup = bindGesture(element)

      return () => {
        surface.current = null
        cleanup?.()
      }
    },
    [bindGesture],
  )

  const point = preview ?? current
  const surfaceProps: JSX.IntrinsicElements['button'] = {
    ref,
    type: 'button',
    disabled: inactive,
    'aria-label': label,
    'aria-description': `X ${point.x}, Y ${point.y}. Use arrow keys to move.`,
    style: { touchAction: 'none' },
    onKeyDown(event) {
      if (event.key === 'Escape' && endDrag()) {
        event.preventDefault()
        return
      }

      if (inactive || dragging.current || !Object.hasOwn(arrows, event.key)) {
        return
      }

      event.preventDefault()

      const [axis, direction] = arrows[event.key as keyof typeof arrows]
      const bounds = axis === 'x' ? xAxis : yAxis
      const step = bounds.step ?? (bounds.max - bounds.min) / 100

      commit({
        ...current,
        [axis]: clampAxis(
          Number((current[axis] + direction * step).toPrecision(15)),
          bounds,
        ),
      })
    },
  }

  return { point, current, commit, surfaceProps }
}

/** Appearance options for a pad and its two coordinate editors. */
export type XYPadProps = XYPadOptions & {
  /** Extra class on the control. */
  className?: string
  /** Visible label for the horizontal field. */
  xLabel?: string
  /** Visible label for the vertical field. */
  yLabel?: string
}

/** Edit two coordinates together with a pad or individually with exact inputs. */
export function XYPad({
  className,
  xLabel = 'X',
  yLabel = 'Y',
  ...options
}: XYPadProps) {
  const { point, current, commit, surfaceProps } = useXYPad(options)
  const { xAxis, yAxis, label } = options
  const percent = (value: number, axis: XYAxis) =>
    isXYAxis(axis)
      ? ((clampAxis(value, axis) - axis.min) / (axis.max - axis.min)) * 100
      : 0

  return (
    <fieldset className={cx(styles.xyPad, className)} aria-label={label}>
      <button {...surfaceProps} className={styles.xySurface}>
        <span
          aria-hidden="true"
          className={styles.xyMarker}
          style={{
            left: `${percent(point.x, xAxis)}%`,
            top: `${percent(point.y, yAxis)}%`,
          }}
        />
      </button>
      <div className={styles.xyFields}>
        <CoordinateField
          axis={xAxis}
          label={xLabel}
          value={point.x}
          disabled={surfaceProps.disabled}
          commit={(x) => commit({ x, y: current.y })}
        />
        <CoordinateField
          axis={yAxis}
          label={yLabel}
          value={point.y}
          disabled={surfaceProps.disabled}
          commit={(y) => commit({ x: current.x, y })}
        />
      </div>
    </fieldset>
  )
}

function CoordinateField({
  axis,
  label,
  value,
  disabled,
  commit,
}: {
  axis: XYAxis
  label: string
  value: number
  disabled?: boolean
  commit: (value: number) => void
}) {
  const [draft, setDraft] = useState<string>()
  const invalid =
    draft !== undefined &&
    (draft.trim() === '' ||
      !Number.isFinite(Number(draft)) ||
      !withinAxis(Number(draft), axis))

  return (
    <TextInput
      label={label}
      type="text"
      inputMode="decimal"
      className={styles.xyCoordinate}
      disabled={disabled}
      value={draft ?? String(value)}
      error={
        invalid ? `Enter a value from ${axis.min} to ${axis.max}.` : undefined
      }
      onValueChange={setDraft}
      onBlur={() => {
        if (draft !== undefined && !invalid && !disabled) {
          setDraft(undefined)
          commit(Number(draft))
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          if (draft !== undefined && !invalid) {
            setDraft(undefined)
            commit(Number(draft))
          }
        } else if (event.key === 'Escape') {
          event.preventDefault()
          setDraft(undefined)
        }
      }}
    />
  )
}
