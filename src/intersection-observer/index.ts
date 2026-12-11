import { useCallback, useEffect, useRef, useState } from 'react'

/** Options passed to the host visibility observer. */
export interface VisibilityOptions {
  /** An ancestor element, or null for the viewport. */
  root?: Element | null
  /** Root expansion in CSS pixel or percentage shorthand. */
  rootMargin?: string
  /** Visibility ratios that trigger notifications, between zero and one. */
  threshold?: number | number[]
}

/** A host visibility measurement in viewport coordinates. */
export type VisibilityEntry = IntersectionObserverEntry

/** Returns whether the current runtime exposes an intersection observer. */
export function isVisibilityObserverSupported(): boolean {
  return typeof globalThis.IntersectionObserver === 'function'
}

/** Error raised when the runtime does not expose intersection observation. */
export class VisibilityObserverUnsupportedError extends Error {
  /** Creates an unsupported-runtime error. */
  constructor() {
    super('Intersection observation is unavailable in this runtime')
    this.name = 'VisibilityObserverUnsupportedError'
  }
}

/** Creates a host observer. The host handles geometry, clipping, invalidation and delivery.
 * @throws VisibilityObserverUnsupportedError when the host has no observer.
 */
export function createVisibilityObserver(
  callback: (
    entries: VisibilityEntry[],
    observer: IntersectionObserver,
  ) => void,
  options: VisibilityOptions = {},
): IntersectionObserver {
  if (!isVisibilityObserverSupported()) {
    throw new VisibilityObserverUnsupportedError()
  }

  return new globalThis.IntersectionObserver(callback, options)
}

/** Options for observing one element in React. */
export interface UseVisibilityObserverOptions extends VisibilityOptions {
  /** Called for every delivered entry. */
  onChange?: (entry: VisibilityEntry) => void
  /** Set false to suspend observation. Defaults to true. */
  enabled?: boolean
}

/** Headless state and refs for observing an element. */
export interface UseVisibilityObserverResult {
  /** Attach to the element to observe. */
  ref: (element: Element | null) => void
  /** Attach to an ancestor to use it as the root unless root is explicitly supplied. */
  rootRef: (element: Element | null) => void
  /** Most recently delivered measurement, or null while awaiting one. */
  entry: VisibilityEntry | null
  /** Whether the latest entry intersects the root. */
  isIntersecting: boolean
  /** Whether the current runtime provides an observer. */
  supported: boolean
  /** An error creating or starting observation, if any. */
  error: Error | null
}

/** Observes a React element and cleans up when its target or options change. */
export function useVisibilityObserver(
  options: UseVisibilityObserverOptions = {},
): UseVisibilityObserverResult {
  const [target, setTarget] = useState<Element | null>(null)
  const [boundRoot, setBoundRoot] = useState<Element | null>(null)
  const [entry, setEntry] = useState<VisibilityEntry | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const onChange = useRef(options.onChange)

  onChange.current = options.onChange

  const root = options.root === undefined ? boundRoot : options.root
  const threshold = Array.isArray(options.threshold)
    ? options.threshold.join(',')
    : options.threshold

  const supported = isVisibilityObserverSupported()
  const ref = useCallback((element: Element | null) => setTarget(element), [])
  const rootRef = useCallback(
    (element: Element | null) => setBoundRoot(element),
    [],
  )

  useEffect(() => {
    setEntry(null)
    setError(null)
    if (!target || options.enabled === false) {
      return
    }

    let active = true
    let observer: IntersectionObserver | undefined

    try {
      observer = createVisibilityObserver(
        (entries) => {
          if (!active) {
            return
          }

          for (const item of entries) {
            setEntry(item)
            onChange.current?.(item)
          }
        },
        { root, rootMargin: options.rootMargin, threshold: options.threshold },
      )

      observer.observe(target)
    } catch (cause) {
      observer?.disconnect()
      setError(cause instanceof Error ? cause : new Error(String(cause)))
    }

    return () => {
      active = false
      observer?.disconnect()
    }
  }, [target, root, options.rootMargin, threshold, options.enabled])

  return {
    ref,
    rootRef,
    entry,
    isIntersecting: entry?.isIntersecting ?? false,
    supported,
    error,
  }
}
