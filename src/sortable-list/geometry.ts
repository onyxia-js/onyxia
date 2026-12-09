/** Return a new order. Invalid indices leave the order unchanged. */
export function arrayMove<T>(
  items: readonly T[],
  from: number,
  to: number,
): T[] {
  const result = [...items]

  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length ||
    from === to
  ) {
    return result
  }

  const moved = result.splice(from, 1)

  result.splice(to, 0, ...moved)
  return result
}

/** Return the requested window and retained rows in controlled order. */
export function windowIndices(
  count: number,
  start: number,
  end: number,
  ...retained: (number | undefined)[]
) {
  const first = Number.isFinite(start)
    ? Math.max(0, Math.min(count, Math.trunc(start)))
    : 0

  const last = Number.isFinite(end)
    ? Math.max(first, Math.min(count, Math.trunc(end)))
    : count

  const outside = [...new Set(retained)]
    .filter(
      (index): index is number =>
        index !== undefined &&
        index >= 0 &&
        index < count &&
        (index < first || index >= last),
    )
    .sort((a, b) => a - b)

  return [
    ...outside.filter((index) => index < first),
    ...Array.from({ length: last - first }, (_, index) => first + index),
    ...outside.filter((index) => index >= last),
  ]
}

/** Read the neighbors of a moved ID from the original order. */
export function reorderNeighbors(
  ids: readonly string[],
  from: number,
  to: number,
) {
  return {
    previousId: ids[from < to ? to : to - 1] ?? null,
    nextId: ids[from > to ? to : to + 1] ?? null,
  }
}

/** Return the index of an existing row after a single insertion move. */
export function projectedIndex(index: number, from: number, to: number) {
  if (index === from) {
    return to
  }

  if (from < index && index <= to) {
    return index - 1
  }

  if (to <= index && index < from) {
    return index + 1
  }

  return index
}

/** Compute a row's displacement while preserving the gaps between layout slots. */
export function projectedOffset(
  rows: readonly { top: number; height: number }[],
  index: number,
  from: number,
  to: number,
) {
  const row = rows[index]
  const source = rows[from]
  const target = rows[to]

  if (!row || !source || !target || from === to) {
    return 0
  }

  if (index === from) {
    return (
      target.top - source.top + (from < to ? target.height - source.height : 0)
    )
  }

  if (from < index && index <= to) {
    const previous = rows[index - 1]

    return previous
      ? previous.top + previous.height - source.height - row.top
      : 0
  }

  if (to <= index && index < from) {
    const next = rows[index + 1]

    return next ? next.top + source.height - row.height - row.top : 0
  }

  return 0
}

/** Find the closest row center along the vertical axis. Ties retain the source. */
export function closestRow(
  centers: readonly number[],
  source: number,
  y: number,
  allowed?: ReadonlySet<number>,
) {
  let best = source
  let distance = Math.abs((centers[source] ?? y) - y)

  for (const [index, center] of centers.entries()) {
    const next = Math.abs(center - y)

    if (next < distance && (!allowed || allowed.has(index))) {
      best = index
      distance = next
    }
  }

  return best
}

/** Find the closest row in strictly ascending centers without scanning the list. */
export function closestOrderedRow(
  centers: readonly number[],
  source: number,
  y: number,
) {
  const sourceCenter = centers[source]

  if (sourceCenter === undefined) {
    return source
  }

  let low = 0
  let high = centers.length

  while (low < high) {
    const middle = Math.floor((low + high) / 2)

    if ((centers[middle] as number) < y) {
      low = middle + 1
    } else {
      high = middle
    }
  }

  const before = centers[low - 1]
  const after = centers[low]
  const beforeDistance = before === undefined ? Infinity : Math.abs(before - y)
  const afterDistance = after === undefined ? Infinity : Math.abs(after - y)
  const nearestDistance = Math.min(beforeDistance, afterDistance)

  if (!(nearestDistance < Math.abs(sourceCenter - y))) {
    return source
  }

  return beforeDistance <= afterDistance ? low - 1 : low
}

/** Find the first eligible index starting at candidate and stepping toward the list boundary. */
export function findDestination(
  candidate: number,
  direction: -1 | 1,
  count: number,
  allows: (index: number) => boolean,
) {
  for (let index = candidate; index >= 0 && index < count; index += direction) {
    if (allows(index)) {
      return index
    }
  }
}

/** Compute a bounded scroll step and preserve subpixel travel between frames. */
export function edgeScrollStep(
  y: number,
  height: number,
  offset: number,
  max: number,
  elapsedMs: number,
  remainder: number,
  edgeSize: number,
  maxSpeed: number,
) {
  const threshold = Math.min(edgeSize, height / 2)

  if (threshold <= 0 || maxSpeed <= 0) {
    return { next: offset, remainder: 0 }
  }

  const strength =
    (Math.max(0, y - height + threshold) - Math.max(0, threshold - y)) /
    threshold

  if (strength === 0 || (strength < 0 ? offset <= 0 : offset >= max)) {
    return { next: offset, remainder: 0 }
  }

  const elapsed = Math.max(0, Math.min(elapsedMs, 50))
  const distance =
    (maxSpeed * Math.max(-1, Math.min(1, strength)) * elapsed) / 1000

  const travel =
    distance + (Math.sign(remainder) === Math.sign(strength) ? remainder : 0)

  const step = Math.trunc(travel)
  const next = Math.max(0, Math.min(max, offset + step))

  return {
    next,
    remainder: step === 0 || (next > 0 && next < max) ? travel - step : 0,
  }
}
