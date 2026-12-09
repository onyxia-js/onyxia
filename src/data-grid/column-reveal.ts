type Column = {
  id: string;
  getSize(): number;
  getIsPinned(): false | "start" | "end";
};

export function columnRevealOffset({
  columns,
  id,
  direction,
  viewport,
  offset,
  startGutter,
  endGutter,
}: {
  columns: readonly Column[];
  id: string;
  direction: "ltr" | "rtl";
  viewport: number;
  offset: number;
  startGutter: number;
  endGutter: number;
}): number | undefined {
  const index = columns.findIndex((column) => column.id === id);
  const target = columns[index];
  if (!target || viewport <= 0) return undefined;

  const width = (items: readonly Column[]) =>
    items.reduce((total, column) => total + column.getSize(), 0);
  const total = startGutter + width(columns) + endGutter;
  const overflow = Math.max(0, total - viewport);
  const clamp = (value: number) => Math.max(0, Math.min(value, overflow));
  const current = clamp(offset);
  if (target.getIsPinned() || overflow === 0) return current;

  const startPins = columns.filter(
    (column) => column.getIsPinned() === "start",
  );
  const endPins = columns.filter((column) => column.getIsPinned() === "end");
  const startInset = startPins.length ? startGutter + width(startPins) : 0;
  const endInset = endPins.length ? endGutter + width(endPins) : 0;
  const rtl = direction === "rtl";
  const leftInset = rtl ? endInset : startInset;
  const rightInset = rtl ? startInset : endInset;
  const logicalStart = startGutter + width(columns.slice(0, index));
  const size = target.getSize();
  const left = rtl ? total - logicalStart - size : logicalStart;
  const right = left + size;

  if (size > viewport - leftInset - rightInset) {
    // An oversized column can only reveal one edge at a time.
    return clamp(rtl ? right - viewport + rightInset : left - leftInset);
  }

  if (left < current + leftInset) return clamp(left - leftInset);
  if (right > current + viewport - rightInset)
    return clamp(right - viewport + rightInset);
  return current;
}
