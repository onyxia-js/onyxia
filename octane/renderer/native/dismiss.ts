// A single foreground navigation host owns the Android Back handler.
const stack = new Set<() => void>()
const observers = new Set<() => void>()

export function watchOverlays(refresh: () => void) {
  observers.add(refresh)
  return () => {
    observers.delete(refresh)
  }
}

export function topOverlay() {
  return [...stack].at(-1)
}

export function pushOverlay(close: () => void) {
  stack.add(close)
  for (const refresh of observers) {
    refresh()
  }

  return () => {
    stack.delete(close)
    for (const refresh of observers) {
      refresh()
    }
  }
}
