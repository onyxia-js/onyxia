/** A category and its numeric value. */
export interface ChartDatum {
  /** Category label displayed on the horizontal axis. */
  x: string
  /** Finite value measured from zero. */
  y: number
  /** Optional fill override for the mark. */
  color?: string
}

/** A named collection of bar values. */
export interface SeriesSpec {
  /** Name shown in the legend and mark labels. */
  name: string
  /** Fill used when a value does not specify a color. */
  color?: string
  /** One value per category. Later entries for the same category are skipped. */
  values: readonly ChartDatum[]
}

/** The datum activated through the chart. */
export interface ChartHit<X = string> {
  /** Zero-based index in the supplied values. */
  index: number
  /** Horizontal value of the activated datum. */
  x: X
  /** Value of the activated datum. */
  y: number
}

/** An activated datum in a named series. */
export interface SeriesHit<X = string> extends ChartHit<X> {
  /** Zero-based index in the supplied series. */
  series: number
}

/** Identity of a selected point, bar, or slice. */
export interface ChartSelection {
  /** Zero-based index in the original series values. */
  index: number
  /** Zero-based series index. Defaults to zero. */
  series?: number
}

/** Space inside the chart reserved for axes and labels. */
export interface ChartMargin {
  /** Space above the plot. */
  top?: number
  /** Space right of the plot. */
  right?: number
  /** Space below the plot. */
  bottom?: number
  /** Space left of the plot. */
  left?: number
}

/** Chart parts that accept caller-supplied CSS classes. */
export type ChartStylePart = 'grid' | 'crosshair' | 'tooltip'

/** Presentation options for an axis. */
export interface AxisSpec<Value> {
  /** Show labels. Defaults to true. */
  labels?: boolean
  /** Show tick marks. Defaults to false. */
  ticks?: boolean
  /** Draw grid lines. Defaults to true on the value axis. */
  grid?: boolean
  /** Hint for the number of labels and grid lines to show. */
  tickCount?: number
  /** Format a tick label. */
  format?: (value: Value) => string
}

/** Dimensions and presentation shared by charts. */
export interface ChartOptions {
  /** Chart width in layout pixels. Omit to follow the container. */
  width?: number
  /** Chart height in layout pixels. Defaults to width divided by aspectRatio. */
  height?: number
  /** Width-to-height ratio used when height is omitted. Defaults to 2. */
  aspectRatio?: number
  /** Accessible name for the chart region. */
  accessibilityLabel: string
  /** Space reserved inside the plot frame. */
  margin?: ChartMargin
  /** Value axis presentation. */
  yAxis?: AxisSpec<number>
  /** Class applied to the chart region. */
  className?: string
  /** Classes for grid lines, crosshairs, and tooltips. */
  classNames?: Partial<Record<ChartStylePart, string>>
  /** Inline styles applied to the chart region. */
  style?: import('react').CSSProperties
  /** Controlled active datum. Pass null to expose an unselected state. */
  selected?: ChartSelection | null
  /** Show the current value while hovering, focusing, or scrubbing. */
  tooltip?: boolean
  /** Draw crosshair rules through the active datum on Cartesian plots. */
  crosshair?: boolean
  /** ID applied to the chart region. */
  id?: string
}

/** Dimensions and presentation shared by bar charts. */
export interface BarChartOptions extends ChartOptions {
  /** Chart kind. */
  type: 'bar'
  /** Category axis presentation. */
  xAxis?: AxisSpec<string>
}

/** Props for a single series supplied as a flat list. */
export interface ChartProps extends BarChartOptions {
  /** Values in display order. Non-finite values are skipped. */
  data: readonly ChartDatum[]
  /** Default fill color of the bars. */
  color?: string
  /** Called when a bar is activated through its button action. */
  onPress?: (hit: ChartHit) => void
  /** Receives changes during a press and null when the scrub clears. */
  onScrub?: (hit: ChartHit | null) => void
  /** Use SeriesChartProps to supply named series. */
  series?: never
}

/** Props for grouped or stacked named series. */
export interface SeriesChartProps extends BarChartOptions {
  /** Named series in legend and grouping order. */
  series: readonly SeriesSpec[]
  /** Stack positive and negative values separately at zero. */
  stacked?: boolean
  /** Show a labeled color key below the plot. */
  legend?: boolean
  /** Called when a bar is activated through its button action. */
  onPress?: (hit: SeriesHit) => void
  /** Receives changes during a press and null when the scrub clears. */
  onScrub?: (hit: SeriesHit | null) => void
  /** Use ChartProps to supply a flat list. */
  data?: never
}

/** Horizontal values supported by continuous and categorical plots. */
export type ChartX = string | number | Date

/** A point or slice supplied to a plot. */
export interface PlotDatum {
  /** Category, numeric coordinate, or date. */
  x: ChartX
  /** Value or a gap. Non-finite values are treated as gaps. */
  y: number | null
  /** Optional point or slice color. */
  color?: string
}

/** A named collection of points or slices. */
export interface PlotSeries {
  /** Name used in legends and accessible labels. */
  name: string
  /** Default color of this series. */
  color?: string
  /** Data in input order. */
  values: readonly PlotDatum[]
}

/** Props for continuous, categorical, and radial charts. */
export interface PlotChartProps extends ChartOptions {
  /** Mark geometry. Pie also supports a donut via innerRadiusRatio. */
  type: 'line' | 'area' | 'scatter' | 'pie'
  /** Named data series. */
  series: readonly PlotSeries[]
  /** Horizontal scale. Defaults to the first valid coordinate's type. */
  xScale?: 'category' | 'linear' | 'time'
  /** Horizontal axis presentation. */
  xAxis?: AxisSpec<ChartX>
  /** Show a legend for the series or pie slices. */
  legend?: boolean
  /** Pie hole radius divided by the outer radius. Defaults to zero. */
  innerRadiusRatio?: number
  /** Called with the original series and datum indexes on activation. */
  onPress?: (hit: SeriesHit<ChartX>) => void
  /** Receives changes during a press and null when the scrub clears. */
  onScrub?: (hit: SeriesHit<ChartX> | null) => void
}
