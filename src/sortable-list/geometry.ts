/** Return a new order. Invalid indices leave the order unchanged. */
export function arrayMove<T>(
  items: readonly T[],
  from: number,
  to: number,
): T[] {
  const result = [...items];

  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length ||
    from === to
  ) {
    return result;
  }

  const moved = result.splice(from, 1);
  result.splice(to, 0, ...moved);
  return result;
}

/** Find the closest row center along the vertical axis. Ties retain the source. */
export function closestRow(
  centers: readonly number[],
  source: number,
  y: number,
  allowed?: ReadonlySet<number>,
) {
  let best = source;
  let distance = Math.abs((centers[source] ?? y) - y);
  for (const [index, center] of centers.entries()) {
    const next = Math.abs(center - y);
    if (next < distance && (!allowed || allowed.has(index))) {
      best = index;
      distance = next;
    }
  }
  return best;
}

/** Find the first eligible index starting at candidate and stepping toward the list boundary. */
export function findDestination(
  candidate: number,
  direction: -1 | 1,
  count: number,
  allows: (index: number) => boolean,
) {
  for (let index = candidate; index >= 0 && index < count; index += direction) {
    if (allows(index)) return index;
  }
}

/** Compute a bounded scroll step from the pointer position in the viewport. */
export function edgeOffset(
  y: number,
  height: number,
  offset: number,
  max: number,
) {
  const threshold = Math.min(40, height / 2);
  if (threshold <= 0) return offset;
  const strength =
    (Math.max(0, y - height + threshold) - Math.max(0, threshold - y)) /
    threshold;
  const step = Math.round(12 * Math.max(-1, Math.min(1, strength)));
  return Math.max(0, Math.min(max, offset + step));
}
