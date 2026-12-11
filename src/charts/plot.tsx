import { useMemo, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './chart.module.css'
import {
  ChartCursor,
  isSelected,
  plotCoordinates,
  useChartCursor,
} from 'onyxia/charts/interaction.js'

import { computePlotScene, formatX, hitTestPlot } from 'onyxia/charts/plot-scene.js'
import type { PlotChartProps } from 'onyxia/charts/types.js'

export function PlotChart({
  props,
  width,
  height,
}: {
  props: PlotChartProps
  width: number
  height: number
}) {
  const { onPress, onScrub, tooltip, crosshair, xAxis, yAxis } = props
  const [showData, setShowData] = useState(false)
  const scene = useMemo(
    () => computePlotScene(props, width, height),
    [props, width, height],
  )

  function labelFor({
    hit,
    name,
  }: NonNullable<typeof scene>['points'][number]) {
    const category = xAxis?.format?.(hit.x) ?? formatX(hit.x)
    const value = yAxis?.format?.(hit.y) ?? String(hit.y)

    return `${name ? `${name}, ` : ''}${category}: ${value}`
  }

  const cursor = useChartCursor({
    width,
    height,
    tooltip,
    crosshair,
    onScrub,
    hitAt(x, y) {
      const point = scene && hitTestPlot(scene, props.type, x, y)

      return point?.hit ?? null
    },
  })

  const active = scene?.points.find(
    ({ hit }) =>
      hit.series === cursor.active?.series &&
      hit.index === cursor.active?.index,
  )

  const selectedKey =
    props.selected && `${props.selected.series ?? 0}-${props.selected.index}`

  const selectedSlice =
    scene?.radii && selectedKey
      ? scene.paths.find(({ key }) => key === selectedKey)
      : undefined

  return (
    <>
      {scene && scene.points.length > 0 ? (
        <>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: The chart data buttons provide keyboard and assistive activation. */}
          <div
            role="presentation"
            style={{
              position: 'relative',
              width,
              height,
              touchAction:
                onScrub || tooltip || crosshair ? 'pan-y' : undefined,
            }}
            {...cursor.handlers}
            onClick={
              onPress
                ? (event) => {
                    if (!cursor.allowClick(event)) {
                      return
                    }

                    const { x, y } = plotCoordinates(event, width, height)
                    const point = hitTestPlot(scene, props.type, x, y)

                    if (point) {
                      onPress(point.hit)
                    }
                  }
                : undefined
            }
          >
            <svg
              width={width}
              height={height}
              viewBox={`0 0 ${width} ${height}`}
              aria-hidden="true"
            >
              {scene.rules.map(({ x1, x2, y1, y2 }) => (
                <line
                  key={`${x1}-${x2}-${y1}-${y2}`}
                  x1={x1}
                  x2={x2}
                  y1={y1}
                  y2={y2}
                  className={cx(styles.grid, props.classNames?.grid)}
                  strokeOpacity={0.5}
                />
              ))}
              <g
                transform={
                  scene.radii
                    ? `translate(${scene.plot.x + scene.plot.width / 2} ${scene.plot.y + scene.plot.height / 2})`
                    : undefined
                }
              >
                {scene.paths.map(({ key, d, stroke, fill, opacity }) => (
                  <path
                    key={key}
                    d={d}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={2}
                    fillOpacity={opacity}
                  />
                ))}
                {selectedSlice && (
                  <path
                    d={selectedSlice.d}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                  />
                )}
              </g>
              {props.type !== 'pie' &&
                scene.points.map(({ x, y, color, hit }) => {
                  const selected = isSelected(props.selected, hit)
                  const radius = props.type === 'scatter' ? 4 : 2

                  return (
                    <circle
                      key={`${hit.series}-${hit.index}`}
                      cx={x}
                      cy={y}
                      r={radius + (selected ? 2 : 0)}
                      fill={color}
                      stroke={selected ? 'currentColor' : undefined}
                      strokeWidth={2}
                    />
                  )
                })}
            </svg>
            {scene.labels.map(({ x, y, text, width, align }) => (
              <span
                key={`${align}-${x}-${y}-${text}`}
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
            <ChartCursor
              datum={active && { ...active, label: labelFor(active) }}
              width={width}
              plot={scene.plot}
              tooltip={tooltip}
              crosshair={crosshair && !scene.radii}
              classNames={props.classNames}
            />
          </div>
          {props.legend && (
            <ul
              aria-label="Legend"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 12,
                listStyle: 'none',
                padding: 0,
                margin: 0,
              }}
            >
              {scene.legend.map(({ key, name, color }) => (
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
          <button
            type="button"
            aria-expanded={showData}
            onClick={() => setShowData(!showData)}
          >
            Chart data
          </button>
          {showData && (
            <ul aria-label="Chart values">
              {scene.points.map((point) => {
                const { hit } = point
                const label = labelFor(point)
                const selected = isSelected(props.selected, hit)

                return (
                  <li
                    key={`${hit.series}-${hit.index}`}
                    aria-current={!onPress && selected ? true : undefined}
                  >
                    {onPress ? (
                      <button
                        type="button"
                        aria-label={label}
                        aria-pressed={
                          props.selected === undefined ? undefined : selected
                        }
                        onFocus={() => cursor.preview(hit)}
                        onBlur={() => cursor.preview(null)}
                        onClick={() => onPress(hit)}
                      >
                        {label}
                      </button>
                    ) : (
                      label
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      ) : (
        <p>No data to display</p>
      )}
    </>
  )
}
