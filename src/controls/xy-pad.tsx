import { Rounded } from 'onyxia/polish/corners.js'
import { type GestureEvent, Gestures, useGesture } from 'one/gestures'
import type { JSX } from 'one/jsx'
import { useCallback, useRef, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import { CoordinateField } from 'onyxia/controls/coordinate-field.js'
import {
  clampAxis,
  xyAxis,
  sameXYPoint,
  snapAxis,
  withinAxis,
  type XYAxis,
  type XYPoint,
} from 'onyxia/internal/xy-value.js'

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
export function useXYPad(
  options: XYPadOptions,
  graph?: {
    /** Measure this shared graph instead of the handle. Handles only respond to drags and keys. */
    ref: { current: HTMLDivElement | null }
    /** Return false to reject a drag, for example while a different handle is active. */
    begin(): boolean
  },
) {
  const { label, xAxis, yAxis, value, defaultValue, disabled, onValueChange, onPreview } = options
  const [inner, setInner] = useState(defaultValue ?? { x: xAxis.min, y: yAxis.min })

  const [preview, setPreview] = useState<XYPoint>()
  const dragging = useRef(false)
  const surface = useRef<HTMLButtonElement | null>(null)
  const current = value ?? inner
  const inactive = disabled || !xyAxis.allows(xAxis) || !xyAxis.allows(yAxis)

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
    const rect = (graph?.ref.current ?? surface.current)?.getBoundingClientRect()

    if (!rect?.width || !rect.height) {
      return
    }

    return {
      x: snapAxis(
        xAxis.min + ((event.windowX - rect.left) / rect.width) * (xAxis.max - xAxis.min),
        xAxis,
      ),
      y: snapAxis(
        yAxis.min + ((event.windowY - rect.top) / rect.height) * (yAxis.max - yAxis.min),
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

  const pan = Gestures.pan({
    minDist: 3,
    maxPointers: 1,
    onStart(event) {
      if (graph && !graph.begin()) {
        return
      }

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
  })

  const bindGesture = useGesture(
    inactive
      ? undefined
      : graph
        ? pan
        : Gestures.exclusive(
            pan,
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
        [axis]: clampAxis(Number((current[axis] + direction * step).toPrecision(15)), bounds),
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
export function XYPad({ className, xLabel = 'X', yLabel = 'Y', ...options }: XYPadProps) {
  const { point, current, commit, surfaceProps } = useXYPad(options)
  const { xAxis, yAxis, label } = options
  const percent = (value: number, axis: XYAxis) =>
    xyAxis.allows(axis) ? ((clampAxis(value, axis) - axis.min) / (axis.max - axis.min)) * 100 : 0

  return (
    <fieldset className={cx(styles.xyPad, className)} aria-label={label}>
      <Rounded.button {...surfaceProps} className={styles.xySurface}>
        <span
          aria-hidden="true"
          className={styles.xyMarker}
          style={{
            left: `${percent(point.x, xAxis)}%`,
            top: `${percent(point.y, yAxis)}%`,
          }}
        />
      </Rounded.button>
      <div className={styles.xyFields}>
        <CoordinateField
          min={xAxis.min}
          max={xAxis.max}
          className={styles.xyCoordinate}
          label={xLabel}
          value={point.x}
          disabled={surfaceProps.disabled}
          commit={(x) => commit({ x, y: current.y })}
        />
        <CoordinateField
          min={yAxis.min}
          max={yAxis.max}
          className={styles.xyCoordinate}
          label={yLabel}
          value={point.y}
          disabled={surfaceProps.disabled}
          commit={(y) => commit({ x: current.x, y })}
        />
      </div>
    </fieldset>
  )
}
