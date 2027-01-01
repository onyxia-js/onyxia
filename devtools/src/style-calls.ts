import { utf8Size } from './utf8.js'

export type StyleCall = {
  location: string
  source: string
  className: string
}

export const maxStyleBytes = 48 * 1024

// Keep the most recently discovered call sites in a stable order across rerenders.
const calls = new Map<string, StyleCall>()

export function recordStyle(className: unknown, location: string, source: string) {
  if (typeof className !== 'string') {
    return
  }

  // Never show or copy a partial class list. Discard entries that cannot fit
  // even before UTF-8 encoding, including any previous value at this site.
  if (className.length + location.length + source.length > maxStyleBytes) {
    calls.delete(location)
    return
  }

  const previous = calls.get(location)
  const entry = { location, source, className }

  calls.set(location, entry)
  if (!previous && calls.size > 64) {
    const first = calls.keys().next()

    if (!first.done) {
      calls.delete(first.value)
    }
  }
}

// Each recording replaces the entry, even when a component reuses the same class.
export function captureStyleCalls(budget: number) {
  const previous = new Set(calls.values())

  return () => styleCalls(budget, previous)
}

export function styleCalls(budget: number, previous?: ReadonlySet<StyleCall>): StyleCall[] {
  const result: StyleCall[] = []

  for (const entry of Array.from(calls.values()).reverse()) {
    if (previous?.has(entry) || entry.className.length > budget) {
      continue
    }

    const cost = utf8Size(JSON.stringify(entry)) + 1

    if (cost > budget) {
      continue
    }

    result.push(entry)
    budget -= cost
  }

  return result
}
