import { Rounded } from 'onyxia/polish/corners.js'
import { useLayoutEffect, useRef, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import type { ChartOptions, ChartSelection, SeriesHit } from 'onyxia/charts/types.js'
import styles from './chart.module.css'

type PositionEvent = {
  clientX: number
  clientY: number
  currentTarget: {
    getBoundingClientRect(): {
      left: number
      top: number
      width: number
      height: number
    }
  }
}

type ChartPointerEvent = PositionEvent & {
  pointerId: number
  pointerType: string
  button: number
}

export function plotCoordinates(event: PositionEvent, width: number, height: number) {
  const rect = event.currentTarget.getBoundingClientRect()

  return {
    x: (event.clientX - rect.left) * (rect.width > 0 ? width / rect.width : 1),
    y: (event.clientY - rect.top) * (rect.height > 0 ? height / rect.height : 1),
  }
}

export function isSelected(
  selection: ChartSelection | null | undefined,
  hit: { series: number; index: number },
) {
  return selection?.index === hit.index && (selection.series ?? 0) === hit.series
}

function samePoint<X>(a: SeriesHit<X> | null, b: SeriesHit<X> | null) {
  return (
    a === b ||
    (a &&
      b &&
      a.series === b.series &&
      a.index === b.index &&
      a.y === b.y &&
      String(a.x) === String(b.x))
  )
}

/** Pointer phases adapted from @octane-xplat/charts. See the root LICENSE. */
export function useChartCursor<X>({
  hasData,
  tooltip,
  crosshair,
  onScrub,
  width,
  height,
  hitAt,
}: Pick<ChartOptions, 'tooltip' | 'crosshair'> & {
  hasData: boolean
  onScrub?: (hit: SeriesHit<X> | null) => void
  width: number
  height: number
  hitAt: (x: number, y: number) => SeriesHit<X> | null
}) {
  const visible = tooltip || crosshair
  const [active, setActive] = useState<SeriesHit<X> | null>(null)
  const press = useRef<{ id: number; x: number; y: number } | null>(null)
  const lastScrub = useRef<SeriesHit<X> | null>(null)
  const dragged = useRef(false)

  function preview(hit: SeriesHit<X> | null) {
    if (visible) {
      setActive((previous) => (samePoint(previous, hit) ? previous : hit))
    }
  }

  function emit(hit: SeriesHit<X> | null) {
    preview(hit)
    if (samePoint(lastScrub.current, hit)) {
      return
    }

    lastScrub.current = hit
    onScrub?.(hit)
  }

  function locate(event: ChartPointerEvent) {
    const { x, y } = plotCoordinates(event, width, height)

    return hitAt(x, y)
  }

  function clear() {
    if (press.current) {
      press.current = null
      emit(null)
    } else {
      preview(null)
    }
  }

  const interactive = hasData && !!(visible || onScrub)

  // A removed plot or handler cannot receive the pointer's final event.
  useLayoutEffect(() => {
    if (!interactive) {
      press.current = null
      dragged.current = false
      setActive(null)
      if (lastScrub.current) {
        lastScrub.current = null
        onScrub?.(null)
      }
    }
  }, [interactive, onScrub])

  const handlers = interactive
    ? {
        onPointerDown(event: ChartPointerEvent) {
          if (event.button !== 0 || press.current) {
            return
          }

          dragged.current = false
          press.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
          }

          emit(locate(event))
        },
        onPointerMove(event: ChartPointerEvent) {
          const start = press.current

          if (!start) {
            if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
              preview(locate(event))
            }

            return
          }

          if (start.id !== event.pointerId) {
            return
          }

          dragged.current ||= Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 5

          emit(locate(event))
        },
        onPointerUp(event: ChartPointerEvent) {
          if (press.current?.id === event.pointerId) {
            clear()
          }
        },
        onPointerCancel(event: ChartPointerEvent) {
          if (press.current?.id !== event.pointerId) {
            return
          }

          dragged.current = true
          clear()
        },
        onPointerLeave(event: ChartPointerEvent) {
          if (press.current && press.current.id !== event.pointerId) {
            return
          }

          dragged.current ||= press.current !== null
          clear()
        },
      }
    : {}

  return {
    active: visible ? active : null,
    handlers,
    preview,
    allowClick(event: { detail: number }) {
      const allowed = !dragged.current || event.detail === 0

      dragged.current = false
      return allowed
    },
  }
}

export function ChartCursor({
  datum,
  tooltip,
  crosshair,
  width,
  plot,
  classNames,
}: Pick<ChartOptions, 'tooltip' | 'crosshair'> & {
  datum: { x: number; y: number; label: string } | undefined
  width: number
  plot: { x: number; y: number; width: number; height: number }
  classNames?: ChartOptions['classNames']
}) {
  if (!datum) {
    return null
  }

  const maxWidth = Math.min(180, width)

  return (
    <>
      {crosshair && (
        <>
          <span
            aria-hidden="true"
            style={{
              pointerEvents: 'none',
              position: 'absolute',
              left: datum.x,
              top: plot.y,
              width: 1,
              height: plot.height,
            }}
            className={cx(styles.crosshair, classNames?.crosshair)}
          />
          <span
            aria-hidden="true"
            style={{
              pointerEvents: 'none',
              position: 'absolute',
              left: plot.x,
              top: datum.y,
              width: plot.width,
              height: 1,
            }}
            className={cx(styles.crosshair, classNames?.crosshair)}
          />
        </>
      )}
      {tooltip && (
        <Rounded.span
          cornerRadius={4}
          aria-hidden="true"
          style={{
            pointerEvents: 'none',
            position: 'absolute',
            top: 0,
            left: Math.min(width - maxWidth, Math.max(0, datum.x + 8)),
            maxWidth,
            padding: '3px 6px',
            borderRadius: 4,
            fontSize: 12,
            overflowWrap: 'anywhere',
          }}
          className={cx(styles.tooltip, classNames?.tooltip)}
        >
          {datum.label}
        </Rounded.span>
      )}
    </>
  )
}
