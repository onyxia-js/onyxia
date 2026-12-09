import { describe, expect, test } from "bun:test";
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
