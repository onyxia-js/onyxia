import { utf8Size } from './utf8.js'

export type StyleCall = {
  location: string
  source: string
  className: string
}

// Keep the most recently discovered call sites in a stable order across rerenders.
const calls = new Map<string, StyleCall>()

export function recordStyle(className: unknown, location: string, source: string) {
  if (typeof className !== 'string') {
    return
  }

  const previous = calls.get(location)
  const entry = { location, source, className: className.slice(0, 512) }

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
    if (previous?.has(entry)) {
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
