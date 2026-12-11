// Scale and mark construction adapted from @octane-xplat/charts. See the root LICENSE.
import { format } from 'd3-format'
import { scaleLinear, scalePoint, scaleUtc } from 'd3-scale'
import { arc, area, line, pie } from 'd3-shape'
import type { AxisSpec, ChartX, PlotChartProps, SeriesHit } from 'onyxia/charts/types.js'

export const palette = [
  'var(--onyxia-chart-series-1, #4e79a7)',
  'var(--onyxia-chart-series-2, #f28e2b)',
  'var(--onyxia-chart-series-3, #e15759)',
  'var(--onyxia-chart-series-4, #76b7b2)',
  'var(--onyxia-chart-series-5, #59a14f)',
]

const formatNumber = format('~s')
const formatDate = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

type Point = {
  x: number
  y: number
  hit: SeriesHit<ChartX>
  color: string
  name: string
}

type Path = {
  key: string
  d: string
  fill: string
  stroke?: string
  opacity?: number
}

type Label = {
  x: number
  y: number
  text: string
  width: number
  align: 'center' | 'right'
}

type Rule = { x1: number; x2: number; y1: number; y2: number }
type Legend = { key: string; name: string; color: string }
type Datum = { hit: SeriesHit<ChartX>; color: string; name: string }
type Plot = { x: number; y: number; width: number; height: number }
type Scene = {
  plot: Plot
  paths: Path[]
  points: Point[]
  labels: Label[]
  rules: Rule[]
  legend: Legend[]
  slices: { point: Point; startAngle: number; endAngle: number }[]
  radii?: { inner: number; outer: number }
}

export function formatX(value: ChartX): string {
  if (value instanceof Date) {
    return formatDate.format(value)
  }

  return typeof value === 'number' ? formatNumber(value) : value
}

function finiteMargin(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value)
    ? Math.max(0, value)
    : fallback
}

function extent(
  values: Iterable<number>,
  includeZero = false,
): [number, number] {
  let low = includeZero ? 0 : Infinity
  let high = includeZero ? 0 : -Infinity

  for (const value of values) {
    if (Number.isFinite(value)) {
      low = Math.min(low, value)
      high = Math.max(high, value)
    }
  }

  if (!Number.isFinite(low)) {
    return [0, 1]
  }

  if (low === high) {
    const pad = Math.max(0.5, Math.abs(low) * 0.01)

    return [
      Number.isFinite(low - pad) ? low - pad : low,
      Number.isFinite(high + pad) ? high + pad : high,
    ]
  }

  return [low, high]
}

function tickCount(value: number | undefined, fallback: number) {
  return Math.max(
    1,
    Math.min(
      50,
      Math.floor(Number.isFinite(value) ? (value ?? fallback) : fallback),
    ),
  )
}

function formatTick<Value extends ChartX>(
  axis: AxisSpec<Value> | undefined,
  value: Value,
) {
  return axis?.format?.(value) ?? formatX(value)
}

function isValidX(x: ChartX) {
  return (
    typeof x === 'string' ||
    Number.isFinite(x instanceof Date ? x.getTime() : x)
  )
}

export function computePlotScene(
  props: PlotChartProps,
  width: number,
  height: number,
): Scene | null {
  const isPie = props.type === 'pie'
  const { margin, xAxis, yAxis } = props
  const left = finiteMargin(
    margin?.left,
    isPie || yAxis?.labels === false ? 10 : 46,
  )

  const top = finiteMargin(margin?.top, 8)
  const plot = {
    x: left,
    y: top,
    width: width - left - finiteMargin(margin?.right, 10),
    height:
      height -
      top -
      finiteMargin(margin?.bottom, isPie || xAxis?.labels === false ? 8 : 26),
  }

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    plot.width <= 0 ||
    plot.height <= 0
  ) {
    return null
  }

  const series = props.series.map(({ name, color, values }, series) => ({
    name,
    color: color ?? palette[series % palette.length],
    values: values.map(({ x, y, color: datumColor }, index): Datum | null =>
      y !== null && Number.isFinite(y) && isValidX(x)
        ? {
            hit: { series, index, x, y },
            name,
            color: datumColor ?? color ?? palette[series % palette.length],
          }
        : null,
    ),
  }))

  if (isPie) {
    // Scale before summing to keep large positive values from overflowing.
    const data = series.flatMap(({ values }) =>
      values.filter(
        (value): value is Datum => value !== null && value.hit.y > 0,
      ),
    )

    const max = data.reduce((value, datum) => Math.max(value, datum.hit.y), 0)
    const radius = Math.min(plot.width, plot.height) / 2
    const ratio = props.innerRadiusRatio ?? 0
    const inner =
      radius * (Number.isFinite(ratio) ? Math.max(0, Math.min(0.99, ratio)) : 0)

    const arcs = pie<Datum>()
      .value((datum) => datum.hit.y / max)
      .sort(null)(data)

    const shape = arc<(typeof arcs)[number]>()
      .innerRadius(inner)
      .outerRadius(radius)

    const cx = plot.x + plot.width / 2
    const cy = plot.y + plot.height / 2
    const paths: Path[] = []
    const slices: Scene['slices'] = []
    const legend: Legend[] = []

    arcs.forEach((slice, order) => {
      const { hit, name } = slice.data
      const color =
        props.series[hit.series].values[hit.index].color ??
        palette[order % palette.length]

      const d = shape(slice)

      if (!d) {
        return
      }

      const [x, y] = shape.centroid(slice)

      paths.push({ key: `${hit.series}-${hit.index}`, d, fill: color })
      slices.push({
        point: { x: cx + x, y: cy + y, hit, name, color },
        startAngle: slice.startAngle,
        endAngle: slice.endAngle,
      })

      legend.push({
        key: `${hit.series}-${hit.index}`,
        name: formatX(hit.x),
        color,
      })
    })

    return {
      plot,
      paths,
      points: slices.map(({ point }) => point),
      labels: [],
      rules: [],
      legend,
      slices,
      radii: { inner, outer: radius },
    }
  }

  const firstX = props.series
    .flatMap(({ values }) => values)
    .find(({ x }) => isValidX(x))?.x

  const kind =
    props.xScale ??
    (firstX instanceof Date
      ? 'time'
      : typeof firstX === 'number'
        ? 'linear'
        : 'category')

  const matches = (value: ChartX) =>
    kind === 'category' ||
    (kind === 'time' ? value instanceof Date : typeof value === 'number')

  const allX = props.series
    .flatMap(({ values }) => values.map(({ x }) => x))
    .filter((value) => isValidX(value) && matches(value))

  const allY = series.flatMap(({ values }) =>
    values.flatMap((datum) =>
      datum && matches(datum.hit.x) ? [datum.hit.y] : [],
    ),
  )

  const xCount = tickCount(xAxis?.tickCount, Math.floor(plot.width / 60))
  const xRange = [plot.x, plot.x + plot.width]
  const xMagnitude = normalization(
    extent(allX.filter((value): value is number => typeof value === 'number')),
  )

  const linear = scaleLinear()
    .domain(
      extent(
        allX.flatMap((value) =>
          typeof value === 'number' ? [value / xMagnitude] : [],
        ),
      ),
    )
    .range(xRange)

  const time = scaleUtc()
    .domain(
      extent(
        allX.flatMap((value) =>
          value instanceof Date ? [value.getTime()] : [],
        ),
      ).map((value) => new Date(value)),
    )
    .range(xRange)

  const categories = new Map(allX.map((value) => [categoryKey(value), value]))
  const category = scalePoint<string>()
    .domain([...categories.keys()])
    .range(xRange)
    .padding(0.5)

  const xAt = (value: ChartX): number | undefined => {
    if (!matches(value)) {
      return undefined
    }

    if (kind === 'category') {
      return category(categoryKey(value))
    }

    return value instanceof Date
      ? time(value)
      : linear(Number(value) / xMagnitude)
  }

  const xTicks: ChartX[] =
    kind === 'category'
      ? [...categories.values()].filter(
          (_, index) => index % Math.ceil(categories.size / xCount) === 0,
        )
      : kind === 'time'
        ? time.ticks(xCount)
        : linear.ticks(xCount).map((value) => value * xMagnitude)

  const yExtent = extent(allY, props.type === 'area')
  const yMagnitude = normalization(yExtent)
  const yRange = [plot.y + plot.height, plot.y]
  const y = scaleLinear()
    .domain(yExtent.map((value) => value / yMagnitude))
    .range(yRange)

  const paths: Path[] = []
  const points: Point[] = []

  for (const [index, item] of series.entries()) {
    const coordinates = item.values.map((datum) => {
      if (!datum) {
        return null
      }

      const x = xAt(datum.hit.x)
      const py = y(datum.hit.y / yMagnitude)

      if (x === undefined || !Number.isFinite(x) || !Number.isFinite(py)) {
        return null
      }

      const point = { ...datum, x, y: py }

      points.push(point)
      return point
    })

    if (props.type === 'scatter') {
      continue
    }

    // D3 uses defined() to split the path into runs at missing values.
    const stroke = line<Point | null>()
      .defined(Boolean)
      .x((point) => point?.x ?? 0)
      .y((point) => point?.y ?? 0)

    if (props.type === 'area') {
      const fill = area<Point | null>()
        .defined(Boolean)
        .x((point) => point?.x ?? 0)
        .y0(y(0))
        .y1((point) => point?.y ?? 0)

      const d = fill(coordinates)

      if (d) {
        paths.push({
          key: `area-${index}`,
          d,
          fill: item.color,
          opacity: 0.24,
        })
      }
    }

    const d = stroke(coordinates)

    if (d) {
      paths.push({ key: `line-${index}`, d, stroke: item.color, fill: 'none' })
    }
  }

  const labels: Label[] = []
  const rules: Rule[] = []
  const labelWidth = Math.min(76, plot.width / Math.max(1, xTicks.length))

  for (const tick of xTicks) {
    const px = xAt(tick)

    if (px === undefined || !Number.isFinite(px)) {
      continue
    }

    if (xAxis?.grid) {
      rules.push({ x1: px, x2: px, y1: plot.y, y2: yRange[0] })
    }

    if (xAxis?.ticks) {
      rules.push({ x1: px, x2: px, y1: yRange[0], y2: yRange[0] + 4 })
    }

    if (xAxis?.labels !== false) {
      labels.push({
        x: Math.max(0, Math.min(width - labelWidth, px - labelWidth / 2)),
        y: yRange[0] + 6,
        width: labelWidth,
        text: formatTick(xAxis, tick),
        align: 'center',
      })
    }
  }

  for (const tick of y.ticks(
    tickCount(yAxis?.tickCount, Math.floor(plot.height / 24)),
  )) {
    const py = y(tick)
    const value = tick * yMagnitude

    if (yAxis?.grid !== false) {
      rules.push({ x1: plot.x, x2: plot.x + plot.width, y1: py, y2: py })
    }

    if (yAxis?.ticks) {
      rules.push({ x1: Math.max(0, plot.x - 4), x2: plot.x, y1: py, y2: py })
    }

    if (yAxis?.labels !== false && Number.isFinite(value)) {
      labels.push({
        x: 0,
        y: py - 6,
        width: Math.max(0, plot.x - 8),
        text: formatTick(yAxis, value),
        align: 'right',
      })
    }
  }

  return {
    plot,
    paths,
    points,
    labels,
    rules,
    legend: series.map(({ name, color }, index) => ({
      key: String(index),
      name,
      color,
    })),
    slices: [],
  }
}

function categoryKey(value: ChartX) {
  return value instanceof Date
    ? `date:${value.getTime()}`
    : `${typeof value}:${value}`
}

function normalization([low, high]: [number, number]) {
  const magnitude = Math.max(Math.abs(low), Math.abs(high))

  return magnitude > 0 && (magnitude > 1e150 || magnitude < 1e-150)
    ? magnitude
    : 1
}

/** Resolve plot coordinates to a slice or the nearest point. */
export function hitTestPlot(
  scene: Scene,
  type: PlotChartProps['type'],
  x: number,
  y: number,
): Point | null {
  const { plot, radii, slices, points } = scene

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null
  }

  if (radii) {
    const dx = x - (plot.x + plot.width / 2)
    const dy = y - (plot.y + plot.height / 2)
    const radius = Math.hypot(dx, dy)

    if (radius < radii.inner || radius > radii.outer) {
      return null
    }

    const turn = 2 * Math.PI
    const angle = (Math.atan2(dx, -dy) + turn) % turn

    return (
      slices.find(
        ({ startAngle, endAngle }) => angle >= startAngle && angle < endAngle,
      )?.point ?? null
    )
  }

  if (
    x < plot.x - 4 ||
    x > plot.x + plot.width + 4 ||
    y < plot.y - 4 ||
    y > plot.y + plot.height + 4
  ) {
    return null
  }

  let closest: Point | null = null
  let horizontal = type === 'scatter' ? 0 : Infinity
  let distance = type === 'scatter' ? 24 : Infinity

  for (const point of points) {
    const dx = type === 'scatter' ? 0 : Math.abs(point.x - x)
    const d = Math.hypot(point.x - x, point.y - y)

    if (dx < horizontal || (dx === horizontal && d < distance)) {
      closest = point
      horizontal = dx
      distance = d
    }
  }

  return closest
}
