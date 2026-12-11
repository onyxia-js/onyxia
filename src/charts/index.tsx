import { useEffect, useMemo, useRef, useState } from 'react'
import { ChartCursor, isSelected, useChartCursor } from 'onyxia/charts/interaction.js'
import { cx } from 'onyxia/cx/index.js'
import { computeScene, hitTest } from 'onyxia/charts/scene.js'
import { PlotChart } from 'onyxia/charts/plot.js'
import styles from './chart.module.css'
import type {
  ChartProps,
  PlotChartProps,
  SeriesChartProps,
  SeriesHit,
} from 'onyxia/charts/types.js'

export type {
  AxisSpec,
  BarChartOptions,
  ChartDatum,
  ChartHit,
  ChartMargin,
  ChartOptions,
  ChartSelection,
  ChartStylePart,
  ChartX,
  PlotChartProps,
  PlotDatum,
  PlotSeries,
  ChartProps,
  SeriesChartProps,
  SeriesHit,
  SeriesSpec,
} from 'onyxia/charts/types.js'

/**
 * Render an accessible bar, line, area, scatter, or pie chart.
 *
 * @featured
 */
export function Chart(props: ChartProps | SeriesChartProps | PlotChartProps) {
  const ref = useRef<HTMLElement>(null)
  const [measuredWidth, setMeasuredWidth] = useState<number>()
  const givenWidth = props.width

  useEffect(() => {
    const section = ref.current

    if (
      !section ||
      givenWidth !== undefined ||
      typeof ResizeObserver === 'undefined'
    ) {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width

      if (width !== undefined && Number.isFinite(width)) {
        setMeasuredWidth(width)
      }
    })

    observer.observe(section)
    return () => observer.disconnect()
  }, [givenWidth])

  const width = givenWidth ?? measuredWidth
  const ratio = props.aspectRatio ?? 2
  const aspectRatio = Number.isFinite(ratio) && ratio > 0 ? ratio : 2
  const height = props.height ?? (width ?? 0) / aspectRatio

  return (
    <section
      ref={ref}
      aria-label={props.accessibilityLabel}
      id={props.id}
      className={props.className}
      style={{
        ...props.style,
        width:
          givenWidth === undefined
            ? '100%'
            : Number.isFinite(givenWidth)
              ? Math.max(0, givenWidth)
              : undefined,
      }}
    >
      {width === undefined ? (
        <div
          aria-hidden="true"
          style={{ width: '100%', height: props.height, aspectRatio }}
        />
      ) : props.type === 'bar' ? (
        <BarChart props={props} width={width} height={height} />
      ) : (
        <PlotChart props={props} width={width} height={height} />
      )}
    </section>
  )
}

function BarChart({
  props,
  width,
  height,
}: {
  props: ChartProps | SeriesChartProps
  width: number
  height: number
}) {
  const scene = useMemo(
    () => computeScene(props, height, width),
    [props, height, width],
  )

  const { onPress, tooltip, crosshair } = props
  function labelFor(bar: NonNullable<typeof scene>['bars'][number]) {
    const { x, y } = bar.datum
    const value = `${x}: ${y}`

    return bar.name ? `${bar.name}, ${value}` : value
  }

  function cursorDatum(bar: NonNullable<typeof scene>['bars'][number]) {
    return {
      hit: bar.datum,
      x: bar.x + bar.width / 2,
      y: bar.valueY,
      label: labelFor(bar),
    }
  }

  const cursor = useChartCursor({
    width,
    height,
    tooltip,
    crosshair,
    hitAt(x, y) {
      const bar = scene && hitTest(scene.bars, x, y)

      return bar?.datum ?? null
    },
    onScrub: props.onScrub
      ? (hit: SeriesHit | null) => {
          if (!hit || props.series) {
            props.onScrub?.(hit)
          } else {
            props.onScrub?.({ index: hit.index, x: hit.x, y: hit.y })
          }
        }
      : undefined,
  })

  if (!scene?.bars.length) {
    return <p>No data to display</p>
  }

  const active = scene.bars.find(
    ({ datum }) =>
      datum.index === cursor.active?.index &&
      datum.series === cursor.active?.series,
  )

  return (
    <>
      <div
        role="presentation"
        style={{
          position: 'relative',
          width,
          height,
          touchAction:
            props.onScrub || tooltip || crosshair ? 'pan-y' : undefined,
        }}
        {...cursor.handlers}
      >
        {scene?.rules.map(({ x, y, width, height }) => (
          <div
            key={`${x}-${y}-${width}-${height}`}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width,
              height,
              opacity: 0.5,
            }}
            className={cx(styles.grid, props.classNames?.grid)}
          />
        ))}
        {scene?.labels.map(({ key, x, y, width, text, align }) => (
          <span
            key={key}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width,
              textAlign: align,
              fontSize: 10,
              lineHeight: 1.2,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {text}
          </span>
        ))}
        {scene?.bars.map((bar) => {
          const label = labelFor(bar)
          const selected = isSelected(props.selected, bar.datum)
          const key = `${bar.datum.series}-${bar.datum.index}`
          const style = {
            position: 'absolute',
            left: bar.x,
            top: bar.y,
            width: bar.width,
            height: bar.height,
            backgroundColor: bar.color,
            boxShadow: selected ? 'inset 0 0 0 2px currentColor' : undefined,
          } as const

          return onPress ? (
            <button
              key={key}
              type="button"
              aria-label={label}
              aria-pressed={props.selected === undefined ? undefined : selected}
              style={{ ...style, padding: 0, borderWidth: 0, borderRadius: 0 }}
              onFocus={() => cursor.preview(bar.datum)}
              onBlur={() => cursor.preview(null)}
              onClick={(event) => {
                if (!cursor.allowClick(event)) {
                  return
                }

                const { series, index, x, y } = bar.datum

                if (props.series) {
                  props.onPress?.({ series, index, x, y })
                } else {
                  props.onPress?.({ index, x, y })
                }
              }}
            />
          ) : (
            <div
              key={key}
              role="img"
              aria-label={label}
              aria-current={selected || undefined}
              style={style}
            />
          )
        })}
        <ChartCursor
          datum={active && cursorDatum(active)}
          width={width}
          plot={scene.plot}
          tooltip={tooltip}
          crosshair={crosshair}
          classNames={props.classNames}
        />
      </div>
      {props.series && props.legend && scene && (
        <ul
          aria-label="Series"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            listStyle: 'none',
            padding: 0,
            margin: 0,
          }}
        >
          {scene.legend.map(({ name, color, key }) => (
            <li
              key={key}
              style={{ display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: color, width: 10, height: 10 }}
              />
              {name}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
