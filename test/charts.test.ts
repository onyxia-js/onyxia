import { describe, expect, test } from "bun:test";
import { Chart } from "onyxia/charts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { computeScene, hitTest } from "../src/charts/scene.ts";
import type { SeriesChartProps } from "../src/charts/types.ts";

const props: SeriesChartProps = {
  type: "bar",
  width: 280,
  accessibilityLabel: "Monthly balance",
  series: [
    {
      name: "Budget",
      values: [
        { x: "Jan", y: 10 },
        { x: "Feb", y: -3 },
        { x: "Mar", y: Number.NaN },
      ],
    },
    {
      name: "Actual",
      values: [
        { x: "Feb", y: -4 },
        { x: "Jan", y: 5 },
        { x: "Feb", y: 20 },
      ],
    },
  ],
};

describe("bar scene", () => {
  test("groups by label across series and retains original input indexes", () => {
    const scene = computeScene(props, 180);
    const [janBudget, febBudget, febActual, janActual] = scene?.bars ?? [];
    expect(scene?.bars).toHaveLength(4);
    expect(janBudget.x).toBeLessThan(janActual.x);
    expect(janActual.x).toBeLessThan(febBudget.x);
    expect(febBudget.x).toBeLessThan(febActual.x);
    expect(
      hitTest(
        scene?.bars ?? [],
        febActual.x + febActual.width / 2,
        febActual.y + febActual.height / 2,
      )?.datum,
    ).toEqual({
      series: 1,
      index: 0,
      x: "Feb",
      y: -4,
    });
  });

  test("stacks both signs away from a common zero baseline", () => {
    const [janBudget, febBudget, febActual, janActual] =
      computeScene({ ...props, stacked: true }, 180)?.bars ?? [];
    expect(janBudget.x).toBe(janActual.x);
    expect(janActual.y + janActual.height).toBeCloseTo(janBudget.y);
    expect(febBudget.x).toBe(febActual.x);
    expect(febBudget.y + febBudget.height).toBeCloseTo(febActual.y);
    expect(janBudget.y + janBudget.height).toBeCloseTo(febBudget.y);
  });

  test("keeps duplicate categories separate for flat data", () => {
    const scene = computeScene(
      {
        type: "bar",
        width: 280,
        accessibilityLabel: "Flat data",
        data: [
          { x: "Jan", y: 0 },
          { x: "Jan", y: 7 },
        ],
      },
      180,
    );
    expect(scene?.bars[0].height).toBe(1);
    expect(scene?.bars[0].x).not.toBe(scene?.bars[1].x);
  });
});

test("keeps extreme finite values and zero anchors inside the bar plot", () => {
  const scene = computeScene(
    {
      type: "bar",
      width: 280,
      accessibilityLabel: "Range",
      data: [
        { x: "Max", y: Number.MAX_VALUE },
        { x: "Min", y: -Number.MAX_VALUE },
        { x: "Zero", y: 0 },
      ],
    },
    180,
  );
  if (!scene) throw new Error("Expected bar scene");

  expect(scene.bars).toHaveLength(3);
  expect(scene.bars[0].valueY).toBe(scene.plot.y);
  expect(scene.bars[1].valueY).toBe(scene.plot.y + scene.plot.height);
  expect(scene.labels.every(({ text }) => !text.includes("Infinity"))).toBe(
    true,
  );
  for (const bar of scene.bars) {
    expect(bar.y).toBeGreaterThanOrEqual(scene.plot.y);
    expect(bar.y + bar.height).toBeLessThanOrEqual(
      scene.plot.y + scene.plot.height,
    );
  }
});

test("chart reflects controlled selection and retains a readable empty state", () => {
  const base = {
    type: "bar" as const,
    width: 280,
    accessibilityLabel: "Monthly volume",
    data: [
      { x: "Jan", y: 12 },
      { x: "Feb", y: 18 },
    ],
  };
  const html = renderToStaticMarkup(
    createElement(Chart, {
      ...base,
      selected: { index: 1 },
      onPress() {},
    }),
  );
  expect(html).toContain('aria-label="Jan: 12" aria-pressed="false"');
  expect(html).toContain('aria-label="Feb: 18" aria-pressed="true"');
  expect(renderToStaticMarkup(createElement(Chart, base))).toContain(
    'role="img" aria-label="Feb: 18"',
  );
  expect(
    renderToStaticMarkup(createElement(Chart, { ...base, data: [] })),
  ).toContain("No data to display");
});
