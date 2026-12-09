import { expect, test } from "bun:test";
import {
  arrayMove,
  closestOrderedRow,
  closestRow,
  edgeScrollStep,
  projectedIndex,
  projectedOffset,
  reorderNeighbors,
  windowIndices,
} from "../src/sortable-list/geometry.ts";

test("edge scrolling travels the same distance at different refresh rates", () => {
  function travel(fps: number) {
    let offset = 200;
    let remainder = 0;
    for (let frame = 0; frame < fps; frame++) {
      const step = edgeScrollStep(
        365,
        400,
        offset,
        1200,
        1000 / fps,
        remainder,
        40,
        720,
      );
      offset = step.next;
      remainder = step.remainder;
    }
    return offset;
  }

  expect(travel(60)).toBe(290);
  expect(travel(120)).toBe(290);
});

test("edge scrolling clears carry at rest and bounds progress after a stalled frame", () => {
  expect(edgeScrollStep(200, 400, 200, 1200, 8, 0.75, 40, 720)).toEqual({
    next: 200,
    remainder: 0,
  });
  expect(edgeScrollStep(400, 400, 200, 1200, 1000, 0, 40, 720)).toEqual({
    next: 236,
    remainder: 0,
  });
  expect(edgeScrollStep(400, 400, 1199, 1200, 1000, 0.75, 40, 720)).toEqual({
    next: 1200,
    remainder: 0,
  });
});

test("edge scrolling reverses direction without carrying travel from the opposite edge", () => {
  expect(edgeScrollStep(0, 400, 200, 1200, 25, 0.75, 40, 720)).toEqual({
    next: 182,
    remainder: 0,
  });
  expect(edgeScrollStep(0, 400, 200, 1200, 25, 0.75, 40, 0)).toEqual({
    next: 200,
    remainder: 0,
  });
});

test("each projected row index matches the committed order in both directions", () => {
  const rows = ["a", "b", "c", "d", "e"];
  for (const from of rows.keys()) {
    for (const to of rows.keys()) {
      const committed = arrayMove(rows, from, to);
      for (const [index, row] of rows.entries()) {
        expect(committed[projectedIndex(index, from, to)]).toBe(row);
      }
    }
  }
});

test("persistence neighbors match the proposed order, including either boundary", () => {
  const ids = ["a", "b", "c", "d", "e"];
  for (const from of ids.keys()) {
    for (const to of ids.keys()) {
      const proposed = arrayMove(ids, from, to);
      expect(reorderNeighbors(ids, from, to)).toEqual({
        previousId: proposed[to - 1] ?? null,
        nextId: proposed[to + 1] ?? null,
      });
    }
  }
});

test("window selection retains the active row once and preserves order", () => {
  expect(windowIndices(1000, 24, 27, 0)).toEqual([0, 24, 25, 26]);
  expect(windowIndices(1000, 24, 27, 31)).toEqual([24, 25, 26, 31]);
  expect(windowIndices(1000, 24, 27, 25)).toEqual([24, 25, 26]);
  expect(windowIndices(3, -4, 9, 2)).toEqual([0, 1, 2]);
});

test("window selection retains keyboard focus independently of drag source", () => {
  expect(windowIndices(1000, 24, 27, 7, 4)).toEqual([4, 7, 24, 25, 26]);
  expect(windowIndices(1000, 24, 27, 7, 7)).toEqual([7, 24, 25, 26]);
});

test("ordered collision lookup matches the scan for ties and uneven rows", () => {
  for (const centers of [[15], [2, 6, 11], [0, 5, 38, 50, 134, 135]]) {
    for (const source of centers.keys()) {
      for (let y = -5; y <= 150; y += 0.5) {
        expect(closestOrderedRow(centers, source, y)).toBe(
          closestRow(centers, source, y),
        );
      }
    }
  }
});

test("ordered collision uses bounded reads in a large list", () => {
  let reads = 0;
  const centers = new Proxy(
    Array.from({ length: 100_000 }, (_, index) => index * 48),
    {
      get(target, property, receiver) {
        if (typeof property === "string" && /^\d+$/.test(property)) reads++;
        return Reflect.get(target, property, receiver);
      },
    },
  );
  expect(closestOrderedRow(centers, 0, 3_600_002)).toBe(75_000);
  expect(reads).toBeLessThan(24);
});

test("projected offsets preserve slot gaps for uneven row heights", () => {
  const rows = [
    { top: 10, height: 22 },
    { top: 38, height: 45 },
    { top: 94, height: 18 },
    { top: 117, height: 26 },
  ];
  const gaps = [6, 11, 5];
  for (const from of rows.keys()) {
    for (const to of rows.keys()) {
      const rearranged = arrayMove(rows, from, to);
      let top = 10;
      for (const [index, row] of rearranged.entries()) {
        expect(
          row.top + projectedOffset(rows, rows.indexOf(row), from, to),
        ).toBe(top);
        top += row.height + (gaps[index] ?? 0);
      }
    }
  }
});
