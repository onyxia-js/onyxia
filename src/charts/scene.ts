// Adapted from @octane-xplat/charts. See the root LICENSE.
import { format } from 'd3-format'
import { scaleBand, scaleLinear } from 'd3-scale'
import { palette } from 'onyxia/charts/plot-scene.js'
import type { ChartProps, SeriesChartProps, SeriesHit } from 'onyxia/charts/types.js'

const formatTick = format('~s')

type Box = { x: number; y: number; width: number; height: number }
type Bar = Box & {
  valueY: number
  datum: SeriesHit
  color: string
  name: string
}

type Label = {
  key: string
  x: number
  y: number
  width: number
  text: string
  align: 'center' | 'right'
}

function marginValue(value: number | undefined, fallback: number) {
  return value !== undefined && Number.isFinite(value)
    ? Math.max(0, value)
    : fallback
}

export function computeScene(
  props: ChartProps | SeriesChartProps,
  height: number,
  width = props.width ?? 0,
) {
  const { margin, xAxis, yAxis } = props
  const left = marginValue(margin?.left, yAxis?.labels === false ? 10 : 46)
  const top = marginValue(margin?.top, 8)
  const plot = {
    x: left,
    y: top,
    width: width - left - marginValue(margin?.right, 10),
    height:
      height -
      top -
      marginValue(margin?.bottom, xAxis?.labels === false ? 10 : 26),
  }

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    plot.width <= 0 ||
    plot.height <= 0
  ) {
    return null
  }

  const series = props.series ?? [
    { name: '', color: props.color, values: props.data },
  ]

  const stacked = props.series !== undefined && props.stacked === true
  const categories = new Map<string | number, number>()
  const categoryLabels: string[] = []
  const positive = new Map<number, number>()
  const negative = new Map<number, number>()
  const values: {
    datum: SeriesHit
    category: number
    from: number
    to: number
    color: string
    name: string
  }[] = []

  let min = 0
  let max = 0

  const legend = series.map(({ values: data, color, name }, seriesIndex) => {
    const fill = color ?? palette[seriesIndex % palette.length]
    const seen = new Set<string>()

    data.forEach(({ x, y, color: datumColor }, index) => {
      if (!Number.isFinite(y) || (props.series && seen.has(x))) {
        return
      }

      seen.add(x)

      const key = props.series ? x : index
      let category = categories.get(key)

      if (category === undefined) {
        category = categories.size
        categories.set(key, category)
        categoryLabels.push(x)
      }

      const stack = y < 0 ? negative : positive
      const from = stacked ? (stack.get(category) ?? 0) : 0
      const to = from + y

      if (!Number.isFinite(to)) {
        return
      }

      stack.set(category, to)
      min = Math.min(min, to)
      max = Math.max(max, to)
      values.push({
        datum: { series: seriesIndex, index, x, y },
        category,
        from,
        to,
        color: datumColor ?? fill,
        name,
      })
    })

    return { name, color: fill, key: seriesIndex }
  })

  const x = scaleBand<number>()
    .domain(categoryLabels.map((_, index) => index))
    .range([plot.x, plot.x + plot.width])
    .paddingInner(0.25)
    .paddingOuter(0.15)

  const groups = scaleBand<number>()
    .domain(series.map((_, index) => index))
    .range([0, x.bandwidth()])
    .padding(stacked || series.length < 2 ? 0 : 0.08)

  // Normalize the domain to keep D3 interpolation finite for large opposite signs.
  const maxAbsolute = Math.max(Math.abs(min), Math.abs(max))
  const magnitude =
    maxAbsolute > 0 && (maxAbsolute < 1e-150 || maxAbsolute > 1e150)
      ? maxAbsolute
      : 1

  const y = scaleLinear()
    .domain([min / magnitude, min === max ? 1 : max / magnitude])
    .range([plot.y + plot.height, plot.y])
    .nice()

  const bars: Bar[] = values.map(
    ({ datum, category, from, to, color, name }) => {
      const start = y(from / magnitude)
      const end = y(to / magnitude)
      const minimumHeight = Math.min(1, plot.height)

      return {
        datum,
        valueY: end,
        color,
        name,
        x:
          (x(category) ?? plot.x) + (stacked ? 0 : (groups(datum.series) ?? 0)),
        y: Math.max(
          plot.y,
          Math.min(start, end, plot.y + plot.height - minimumHeight),
        ),
        width: stacked ? x.bandwidth() : groups.bandwidth(),
        height: Math.max(minimumHeight, Math.abs(start - end)),
      }
    },
  )

  const labels: Label[] = []
  const rules: Box[] = []
  const yCount = tickCount(yAxis?.tickCount, Math.floor(plot.height / 24), 5)
  const ticks = y.ticks(yCount)

  if (!ticks.includes(0)) {
    ticks.push(0)
  }

  for (const tick of ticks) {
    const py = y(tick)

    if (yAxis?.grid !== false || tick === 0) {
      rules.push({ x: plot.x, y: py, width: plot.width, height: 1 })
    }

    if (yAxis?.ticks) {
      rules.push({
        x: Math.max(0, plot.x - 4),
        y: py,
        width: Math.min(4, plot.x),
        height: 1,
      })
    }

    const value = tick * magnitude

    if (yAxis?.labels !== false && Number.isFinite(value)) {
      labels.push({
        key: `y-${tick}`,
        x: 0,
        y: py - 6,
        width: Math.max(0, plot.x - 8),
        align: 'right',
        text:
          yAxis?.format?.(value) ??
          (Math.abs(value) >= 1e24
            ? value.toExponential(3)
            : formatTick(value)),
      })
    }
  }

  const count = tickCount(
    xAxis?.tickCount,
    Math.floor(plot.width / 56),
    categoryLabels.length,
  )

  const labelWidth = Math.min(72, x.step())
  const step = Math.max(1, Math.ceil(categoryLabels.length / count))

  categoryLabels.forEach((label, index) => {
    if (index % step !== 0) {
      return
    }

    const center = (x(index) ?? plot.x) + x.bandwidth() / 2
    const bottom = plot.y + plot.height

    if (xAxis?.grid) {
      rules.push({ x: center, y: plot.y, width: 1, height: plot.height })
    }

    if (xAxis?.ticks) {
      rules.push({ x: center, y: bottom, width: 1, height: 4 })
    }

    if (xAxis?.labels !== false) {
      labels.push({
        key: `x-${index}`,
        x: Math.max(0, Math.min(width - labelWidth, center - labelWidth / 2)),
        y: bottom + 6,
        width: labelWidth,
        align: 'center',
        text: xAxis?.format?.(label) ?? label,
      })
    }
  })

  return { plot, bars, labels, rules, legend }
}

function tickCount(
  requested: number | undefined,
  available: number,
  fallbackMax: number,
) {
  return Math.max(
    1,
    Math.min(
      100,
      Number.isFinite(requested)
        ? Math.floor(requested ?? 1)
        : Math.min(available, fallbackMax),
    ),
  )
}

/** Find the bar containing a plot-space coordinate. Last painted wins at shared edges. */
export function hitTest(bars: readonly Bar[], x: number, y: number) {
  return (
    bars.findLast(
      (bar) =>
        x >= bar.x &&
        x <= bar.x + bar.width &&
        y >= bar.y &&
        y <= bar.y + bar.height,
    ) ?? null
  )
}
