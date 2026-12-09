/** A category and its numeric value. */
export interface ChartDatum {
  /** Category label displayed on the horizontal axis. */
  x: string;
  /** Finite value measured from zero. */
  y: number;
  /** Optional fill override for the mark. */
  color?: string;
}

/** A named collection of bar values. */
export interface SeriesSpec {
  /** Name shown in the legend and mark labels. */
  name: string;
  /** Fill used when a value does not specify a color. */
  color?: string;
  /** One value per category. Later entries for the same category are skipped. */
  values: readonly ChartDatum[];
}

/** The datum activated through the chart. */
export interface ChartHit {
  /** Zero-based index in the supplied values. */
  index: number;
  /** Category of the activated datum. */
  x: string;
  /** Value of the activated datum. */
  y: number;
}

/** An activated datum in a named series. */
export interface SeriesHit extends ChartHit {
  /** Zero-based index in the supplied series. */
  series: number;
}

/** Space inside the chart reserved for axes and labels. */
export interface ChartMargin {
  /** Space above the plot. */
  top?: number;
  /** Space right of the plot. */
  right?: number;
  /** Space below the plot. */
  bottom?: number;
  /** Space left of the plot. */
  left?: number;
}

/** Presentation options for an axis. */
export interface AxisSpec<Value> {
  /** Show labels. Defaults to true. */
  labels?: boolean;
  /** Show tick marks. Defaults to false. */
  ticks?: boolean;
  /** Draw grid lines. Defaults to true on the value axis. */
  grid?: boolean;
  /** Hint for the number of labels and grid lines to show. */
  tickCount?: number;
  /** Format a tick label. */
  format?: (value: Value) => string;
}

/** Dimensions and presentation shared by bar charts. */
export interface BarChartOptions {
  /** Chart kind. */
  type: "bar";
  /** Chart width in layout pixels. */
  width: number;
  /** Chart height in layout pixels. Defaults to width divided by aspectRatio. */
  height?: number;
  /** Width-to-height ratio used when height is omitted. Defaults to 2. */
  aspectRatio?: number;
  /** Accessible name for the chart region. */
  accessibilityLabel: string;
  /** Space reserved inside the plot frame. */
  margin?: ChartMargin;
  /** Category axis presentation. */
  xAxis?: AxisSpec<string>;
  /** Value axis presentation. */
  yAxis?: AxisSpec<number>;
  /** Class applied to the chart region. */
  className?: string;
  /** ID applied to the chart region. */
  id?: string;
}

/** Props for a single series supplied as a flat list. */
export interface ChartProps extends BarChartOptions {
  /** Values in display order. Non-finite values are skipped. */
  data: readonly ChartDatum[];
  /** Default fill color of the bars. */
  color?: string;
  /** Called when a bar is activated through its button action. */
  onPress?: (hit: ChartHit) => void;
  /** Use SeriesChartProps to supply named series. */
  series?: never;
}

/** Props for grouped or stacked named series. */
export interface SeriesChartProps extends BarChartOptions {
  /** Named series in legend and grouping order. */
  series: readonly SeriesSpec[];
  /** Stack positive and negative values separately at zero. */
  stacked?: boolean;
  /** Show a labeled color key below the plot. */
  legend?: boolean;
  /** Called when a bar is activated through its button action. */
  onPress?: (hit: SeriesHit) => void;
  /** Use ChartProps to supply a flat list. */
  data?: never;
}
