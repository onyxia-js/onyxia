// Bar scene and nearest-category hit testing adapted from @octane-xplat/charts.
// See XPLAT-LICENSE for the original MIT notice.
import { format } from "d3-format";
import { scaleBand, scaleLinear } from "d3-scale";
import type { ChartDatum, ChartHit } from "./index.tsx";

const formatTick = format("~s");

export function computeScene(
  data: readonly ChartDatum[],
  width: number,
  height: number,
) {
  const plot = { x: 46, y: 8, width: width - 56, height: height - 34 };
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    plot.width <= 0 ||
    plot.height <= 0
  ) {
    return null;
  }

  const values: ChartHit[] = [];
  let min = 0;
  let max = 0;
  data.forEach(({ x, y }, index) => {
    if (Number.isFinite(y)) {
      values.push({ x, y, index });
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
  });

  const x = scaleBand<number>()
    .domain(values.map(({ index }) => index))
    .range([plot.x, plot.x + plot.width])
    .paddingInner(0.25)
    .paddingOuter(0.15);
  const y = scaleLinear()
    .domain([min, min === max ? 1 : max])
    .range([plot.y + plot.height, plot.y])
    .nice();
  const baseline = y(0);
  const bars = values.map((datum) => {
    const left = x(datum.index) ?? plot.x;
    const width = x.bandwidth();
    return {
      datum,
      x: left,
      y: Math.min(y(datum.y), baseline) - (datum.y === 0 ? 1 : 0),
      width,
      height: Math.max(1, Math.abs(y(datum.y) - baseline)),
      cx: left + width / 2,
      cy: y(datum.y),
    };
  });
  const ticks = y.ticks(Math.max(1, Math.min(5, Math.floor(plot.height / 24))));
  const rules = ticks.map((tick) => ({
    x: plot.x,
    y: y(tick),
    width: plot.width,
    height: 1,
  }));
  const labels: {
    x: number;
    y: number;
    width: number;
    text: string;
    align: "center" | "right";
  }[] = ticks.map((tick) => ({
    x: 0,
    y: y(tick) - 6,
    width: plot.x - 8,
    text: formatTick(tick),
    align: "right",
  }));
  const labelWidth = Math.min(72, x.step());
  const step = Math.ceil(
    bars.length / Math.max(2, Math.floor(plot.width / 56)),
  );
  bars.forEach((bar, index) => {
    if (index % step === 0) {
      labels.push({
        x: Math.max(0, Math.min(width - labelWidth, bar.cx - labelWidth / 2)),
        y: plot.y + plot.height + 6,
        width: labelWidth,
        text: bar.datum.x,
        align: "center",
      });
    }
  });
  return { plot, bars, labels, rules };
}

export function hitTest(
  scene: NonNullable<ReturnType<typeof computeScene>>,
  x: number,
  y: number,
): ChartHit | null {
  const { plot, bars } = scene;
  const slop = 24;
  if (
    x < plot.x - slop ||
    x > plot.x + plot.width + slop ||
    y < plot.y - slop ||
    y > plot.y + plot.height + slop
  ) {
    return null;
  }

  // The Xplat algorithm snaps to the closest category center. This scene has
  // one mark per category, so the nearest-series second pass is unnecessary.
  let closest: ChartHit | null = null;
  let distance = Infinity;
  for (const bar of bars) {
    const dx = Math.abs(bar.cx - x);
    if (dx < distance) {
      closest = bar.datum;
      distance = dx;
    }
  }
  return closest;
}
