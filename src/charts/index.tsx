import { useMemo } from "react";
import { computeScene, hitTest } from "./scene.ts";

/** A category and its numeric value. */
export interface ChartDatum {
  /** Category label displayed on the horizontal axis. */
  x: string;
  /** Finite value measured from zero. */
  y: number;
}

/** The datum activated through the chart. */
export interface ChartHit extends ChartDatum {
  /** Zero-based index in the supplied data. */
  index: number;
}

/** Props for the experimental bar chart. */
export interface ChartProps {
  /** Chart kind. */
  type: "bar";
  /** Values in display order. Non-finite values are skipped. */
  data: readonly ChartDatum[];
  /** Chart width in layout pixels. */
  width: number;
  /** Chart height in layout pixels. */
  height: number;
  /** Accessible name for the chart group. */
  accessibilityLabel: string;
  /** Fill color of the bars. */
  color?: string;
  /** Called when a bar is activated by pointer, touch, or its button action. */
  onPress?: (hit: ChartHit) => void;
}

/** Render a zero-baseline bar chart with labeled data marks. */
export function Chart({
  data,
  width,
  height,
  accessibilityLabel,
  color = "#4e79a7",
  onPress,
}: ChartProps) {
  const scene = useMemo(
    () => computeScene(data, width, height),
    [data, width, height],
  );
  return (
    <section
      aria-label={accessibilityLabel}
      style={{
        position: "relative",
        width: scene ? width : 0,
        height: scene ? height : 0,
      }}
    >
      {scene?.rules.map(({ x, y, width, height }) => (
        <div
          key={y}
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
      {scene?.labels.map(({ x, y, width, text, align }) => (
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
            lineHeight: 12,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {text}
        </span>
      ))}
      {scene?.bars.map((bar) => {
        const label = `${bar.datum.x}: ${bar.datum.y}`;
        const style = {
          position: "absolute",
          left: bar.x,
          top: bar.y,
          width: bar.width,
          height: bar.height,
          backgroundColor: color,
        } as const;
        return onPress ? (
          <button
            key={bar.datum.index}
            type="button"
            aria-label={label}
            style={{ ...style, padding: 0, borderWidth: 0, borderRadius: 0 }}
            onClick={() => {
              const hit = hitTest(scene, bar.cx, bar.cy);
              if (hit) onPress(hit);
            }}
          />
        ) : (
          <div
            key={bar.datum.index}
            role="img"
            aria-label={label}
            style={style}
          />
        );
      })}
    </section>
  );
}
