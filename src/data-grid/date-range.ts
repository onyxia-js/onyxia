import { constructFilterFn } from '@tanstack/table-core'

/** Inclusive calendar-date bounds in YYYY-MM-DD form. Null leaves a bound open. */
export type GridDateRange = readonly [string | null, string | null]

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const date = new Date(`${value}T00:00:00.000Z`)

  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}

/** Parses an inclusive date range. Blanks are open bounds. Invalid or reversed dates return undefined. */
export function parseGridDateRange(
  start: string,
  end: string,
): GridDateRange | undefined {
  const lower = start.trim() || null
  const upper = end.trim() || null

  if (
    (lower !== null && !isCalendarDate(lower)) ||
    (upper !== null && !isCalendarDate(upper)) ||
    (lower !== null && upper !== null && lower > upper)
  ) {
    return
  }

  return [lower, upper]
}

function resolveDateRange(value: unknown) {
  if (!Array.isArray(value) || value.length !== 2) {
    return false
  }

  const [lower, upper] = value

  if (
    (lower !== null && typeof lower !== 'string') ||
    (upper !== null && typeof upper !== 'string')
  ) {
    return false
  }

  return parseGridDateRange(lower ?? '', upper ?? '') ?? false
}

/** Filters ISO calendar-date cells using inclusive bounds and local-time-independent comparisons. */
export const gridDateRangeFilter = constructFilterFn({
  resolveFilterValue: resolveDateRange,
  filter: (value, bounds: GridDateRange | false) => {
    if (!bounds) {
      return false
    }

    const [lower, upper] = bounds

    return (
      (lower === null && upper === null) ||
      (isCalendarDate(value) &&
        (lower === null || value >= lower) &&
        (upper === null || value <= upper))
    )
  },
  autoRemove: (value) =>
    value == null ||
    (Array.isArray(value) && value[0] === null && value[1] === null),
})
