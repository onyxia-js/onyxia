import { useMemo } from "react";
import { computeScene } from "./scene.ts";
import { PlotChart } from "./plot.tsx";
import type { ChartProps, PlotChartProps, SeriesChartProps } from "./types.ts";

/** Chart data, presentation, and selection types. */
export type {
  AxisSpec,
  BarChartOptions,
  ChartDatum,
  ChartHit,
  ChartMargin,
  ChartOptions,
  ChartX,
  PlotChartProps,
  PlotDatum,
  PlotSeries,
  ChartProps,
  SeriesChartProps,
  SeriesHit,
  SeriesSpec,
} from "./types.ts";

/** Render an accessible bar, line, area, scatter, or pie chart. */
export function Chart(props: ChartProps | SeriesChartProps | PlotChartProps) {
  return props.type === "bar" ? (
    <BarChart {...props} />
  ) : (
    <PlotChart {...props} />
  );
}

function BarChart(props: ChartProps | SeriesChartProps) {
  const { width, accessibilityLabel, id, className } = props;
  const ratio = props.aspectRatio ?? 2;
  const height =
    props.height ?? width / (Number.isFinite(ratio) && ratio > 0 ? ratio : 2);
  const scene = useMemo(() => computeScene(props, height), [props, height]);
  const onPress = props.onPress;
  return (
    <section
      aria-label={accessibilityLabel}
      id={id}
      className={className}
      style={{ width: scene ? width : undefined }}
    >
      <div
        style={{
          position: "relative",
          width: scene ? width : 0,
          height: scene ? height : 0,
        }}
      >
        {scene?.rules.map(({ x, y, width, height }) => (
          <div
            key={`${x}-${y}-${width}-${height}`}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: x,
              top: y,
              width,
              height,
              backgroundColor: "#9aa3ad",
              opacity: 0.5,
            }}
          />
        ))}
        {scene?.labels.map(({ key, x, y, width, text, align }) => (
          <span
            key={key}
            aria-hidden="true"
            style={{
              position: "absolute",
              left: x,
              top: y,
              width,
              textAlign: align,
              fontSize: 10,
              lineHeight: "12px",
              pointerEvents: "none",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {text}
          </span>
        ))}
        {scene?.bars.map((bar) => {
          const value = `${bar.datum.x}: ${bar.datum.y}`;
          const label = bar.name ? `${bar.name}, ${value}` : value;
          const key = `${bar.datum.series}-${bar.datum.index}`;
          const style = {
            position: "absolute",
            left: bar.x,
            top: bar.y,
            width: bar.width,
            height: bar.height,
            backgroundColor: bar.color,
          } as const;
          return onPress ? (
            <button
              key={key}
              type="button"
              aria-label={label}
              style={{ ...style, padding: 0, borderWidth: 0, borderRadius: 0 }}
              onClick={() => {
                const { series, index, x, y } = bar.datum;
                if (props.series) props.onPress?.({ series, index, x, y });
                else props.onPress?.({ index, x, y });
              }}
            />
          ) : (
            <div key={key} role="img" aria-label={label} style={style} />
          );
        })}
      </div>
      {props.series && props.legend && scene && (
        <ul
          aria-label="Series"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 12,
            listStyle: "none",
            padding: 0,
            margin: 0,
          }}
        >
          {scene.legend.map(({ name, color, key }) => (
            <li
              key={key}
              style={{ display: "flex", alignItems: "center", gap: 4 }}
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
    </section>
  );
}
