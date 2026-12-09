import { useMemo, useState } from "react";
import { computePlotScene, formatX, hitTestPlot } from "./plot-scene.ts";
import type { PlotChartProps } from "./types.ts";

export function PlotChart(props: PlotChartProps) {
  const { width, accessibilityLabel, onPress, xAxis, yAxis } = props;
  const [showData, setShowData] = useState(false);
  const ratio = props.aspectRatio ?? 2;
  const height =
    props.height ?? width / (Number.isFinite(ratio) && ratio > 0 ? ratio : 2);
  const scene = useMemo(
    () => computePlotScene(props, width, height),
    [props, width, height],
  );
  return (
    <section
      aria-label={accessibilityLabel}
      id={props.id}
      className={props.className}
      style={{ width: scene ? width : undefined }}
    >
      {scene && scene.points.length > 0 ? (
        <>
          {/* biome-ignore lint/a11y/noStaticElementInteractions: The chart data buttons provide keyboard and assistive activation. */}
          <div
            role="presentation"
            style={{ position: "relative", width, height }}
            onClick={
              onPress
                ? (event) => {
                    const { left, top } =
                      event.currentTarget.getBoundingClientRect();
                    const point = hitTestPlot(
                      scene,
                      props.type,
                      event.clientX - left,
                      event.clientY - top,
                    );
                    if (point) onPress(point.hit);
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
                  stroke="#9aa3ad"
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
              </g>
              {props.type !== "pie" &&
                scene.points.map(({ x, y, color, hit }) => (
                  <circle
                    key={`${hit.series}-${hit.index}`}
                    cx={x}
                    cy={y}
                    r={props.type === "scatter" ? 4 : 2}
                    fill={color}
                  />
                ))}
            </svg>
            {scene.labels.map(({ x, y, text, width, align }) => (
              <span
                key={`${align}-${x}-${y}-${text}`}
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
          </div>
          {props.legend && (
            <ul
              aria-label="Legend"
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 12,
                listStyle: "none",
                padding: 0,
                margin: 0,
              }}
            >
              {scene.legend.map(({ key, name, color }) => (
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
          <button
            type="button"
            aria-expanded={showData}
            onClick={() => setShowData(!showData)}
          >
            Chart data
          </button>
          {showData && (
            <ul aria-label="Chart values">
              {scene.points.map(({ hit, name }) => {
                const category = xAxis?.format?.(hit.x) ?? formatX(hit.x);
                const value = yAxis?.format?.(hit.y) ?? String(hit.y);
                const label = `${name ? `${name}, ` : ""}${category}: ${value}`;
                return (
                  <li key={`${hit.series}-${hit.index}`}>
                    {onPress ? (
                      <button
                        type="button"
                        aria-label={label}
                        onClick={() => onPress(hit)}
                      >
                        {label}
                      </button>
                    ) : (
                      label
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <p>No data to display</p>
      )}
    </section>
  );
}
