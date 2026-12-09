import type { Value } from "one/values";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

type Range = { first: number; end: number };
type Track = { index: number } | { gap: number; key: number };

export function columnWindow(
  boundaries: readonly number[],
  left: number,
  right: number,
  overscan: number,
): Range {
  function boundary(value: number, inclusive: boolean) {
    let low = 0;
    let high = boundaries.length;
    while (low < high) {
      const at = Math.floor((low + high) / 2);
      const point = boundaries[at];
      if (point < value || (inclusive && point === value)) low = at + 1;
      else high = at;
    }
    return low;
  }

  const count = boundaries.length - 1;
  const first = Math.min(
    count,
    Math.max(0, boundary(left, true) - 1 - overscan),
  );
  return {
    first,
    end: Math.min(count, Math.max(first, boundary(right, false) + overscan)),
  };
}

export function columnTracks(
  boundaries: readonly number[],
  { first, end }: Range,
  retained: number,
): Track[] {
  const count = boundaries.length - 1;
  const visible = Array.from(
    { length: end - first },
    (_, index) => first + index,
  );
  if (retained >= 0 && retained < first) visible.unshift(retained);
  if (retained >= end && retained < count) visible.push(retained);

  let cursor = 0;
  const tracks: Track[] = [];
  for (const index of visible) {
    if (index > cursor)
      tracks.push({ key: cursor, gap: boundaries[index] - boundaries[cursor] });
    tracks.push({ index });
    cursor = index + 1;
  }
  if (cursor < count)
    tracks.push({ key: cursor, gap: boundaries[count] - boundaries[cursor] });
  return tracks;
}

export function useBodyColumns({
  columns,
  sizing,
  viewport,
  width,
  centerStart,
  offset,
  direction,
  overscan,
  retained,
}: {
  columns: readonly { id: string; getSize(): number }[];
  sizing: object;
  viewport: number;
  width: number;
  centerStart: number;
  offset: Value<number>;
  direction: "ltr" | "rtl";
  overscan: number | undefined;
  retained: string | undefined;
}) {
  const enabled =
    overscan !== undefined && Number.isSafeInteger(overscan) && overscan >= 0;
  // Sizing is a table state slice; the column objects remain stable when their widths change.
  // biome-ignore lint/correctness/useExhaustiveDependencies: Column sizes change with the sizing snapshot.
  const boundaries = useMemo(() => {
    const result = [0];
    if (!enabled) return result;
    for (const column of columns)
      result.push(result[result.length - 1] + column.getSize());
    return result;
  }, [columns, enabled, sizing]);
  const [range, setRange] = useState<Range>();

  const current = useRef<Range | undefined>(undefined);
  const updateOffset = useCallback(
    (physical: number) => {
      if (!enabled || !viewport) return;
      const logical =
        direction === "rtl" ? width - viewport - physical : physical;
      const left = logical - centerStart;
      const next = columnWindow(
        boundaries,
        left,
        left + viewport,
        overscan ?? 0,
      );
      if (
        current.current?.first === next.first &&
        current.current.end === next.end
      )
        return;
      current.current = next;
      setRange(next);
    },
    [boundaries, centerStart, direction, enabled, overscan, viewport, width],
  );

  useLayoutEffect(() => {
    if (!enabled) return;
    const sync = () => updateOffset(offset.get());
    sync();
    return offset.subscribe(sync);
  }, [enabled, offset, updateOffset]);

  const tracks = useMemo(() => {
    if (!enabled) return undefined;
    const first = viewport && range ? Math.min(columns.length, range.first) : 0;
    const end = Math.min(
      columns.length,
      viewport && range ? range.end : 6 + (overscan ?? 0),
    );
    return columnTracks(
      boundaries,
      { first: Math.min(first, end), end },
      columns.findIndex((column) => column.id === retained),
    );
  }, [boundaries, columns, enabled, overscan, range, retained, viewport]);
  return { tracks, updateOffset };
}
