import { type ReadonlyProxy, proxy, readonly } from 'onyxia/valtio/state.js'

/** Vanilla state that owns its data, writes, and change notifications. */
export interface ProjectionSource<State extends object, Write, Result = void> {
  /** Read the current state. The projection copies its plain objects and arrays. */
  getSnapshot(): State

  /** Listen for committed changes and return a function that removes the listener. */
  subscribe(listener: () => void): () => void

  /** Apply a domain write and return its result. Notify listeners when state changes. */
  write(change: Write): Result
}

/** Identity rules for reconciling a projection's lists. */
export interface ValtioProjectionOptions {
  /**
   * Return a stable key for a plain object or array item, or undefined to match by index.
   * Keys must be unique within each array.
   */
  getArrayItemKey?(item: object): string | number | undefined
}

/** A live Valtio view and the write and cleanup operations for its source connection. */
export interface ValtioProjection<State extends object, Write, Result = void> {
  /** Read-only live proxy for use with Valtio snapshot and subscription APIs. */
  readonly state$: ReadonlyProxy<State>

  /** Forward a write to the source and return its result. Throws after disposal. */
  write(change: Write): Result

  /** Unsubscribe from the source. The proxy keeps its last projected state. */
  dispose(): void
}

type Container = Record<string, unknown> | unknown[]
type ItemKey = string | number

/**
 * Keep a Valtio proxy in sync with a vanilla source of plain objects, arrays, and primitives.
 * Source notifications reconcile synchronously. Use Valtio's default batched subscriptions
 * to observe completed updates spanning multiple properties.
 */
export function createProjection<State extends object, Write, Result>(
  source: ProjectionSource<State, Write, Result>,
  options: ValtioProjectionOptions = {},
): ValtioProjection<State, Write, Result> {
  const initial = source.getSnapshot()
  const state$ = proxy((Array.isArray(initial) ? [] : {}) as State)
  const arrayKeys = new WeakMap<Container, Map<string, ItemKey>>()
  let disposed = false
  // Defer eager notifications until the source returns its unsubscribe function.
  let refreshing = true
  let pending = false

  const unsubscribe = source.subscribe(refresh)

  refreshing = false
  try {
    // Read again after subscribing so a change during subscription setup cannot be missed.
    refresh()
  } catch (error) {
    dispose()
    throw error
  }

  return {
    state$: readonly(state$),
    write(change) {
      if (disposed) {
        throw new Error('Cannot write to a disposed Valtio projection.')
      }

      return source.write(change)
    },
    dispose,
  }

  function dispose() {
    if (disposed) {
      return
    }

    disposed = true
    unsubscribe()
  }

  function refresh() {
    pending = true
    // A synchronous Valtio listener can write to the source during reconciliation.
    if (refreshing || disposed) {
      return
    }

    refreshing = true
    try {
      while (pending && !disposed) {
        pending = false

        const next = source.getSnapshot()

        if (
          !isContainer(next) ||
          Array.isArray(next) !== Array.isArray(state$)
        ) {
          throw new TypeError(
            'A Valtio projection requires a consistent plain object or array root.',
          )
        }

        // Prepare the entire update before touching live state so invalid input leaves it intact.
        const apply: (() => void)[] = []

        prepare(state$ as Container, next, new Set(), apply)
        for (const update of apply) {
          update()
        }
      }
    } finally {
      refreshing = false
    }
  }

  function prepare(
    target: Container,
    next: Container,
    ancestors: Set<Container>,
    apply: (() => void)[],
  ) {
    if (ancestors.has(next)) {
      throw new TypeError('A Valtio projection snapshot cannot contain cycles.')
    }

    ancestors.add(next)

    const previousKeys = arrayKeys.get(target)
    const previousItems = new Map<ItemKey, unknown>()

    for (const [index, key] of previousKeys ?? []) {
      previousItems.set(key, Reflect.get(target, index))
    }

    const nextKeys = new Map<string, ItemKey>()
    const seenKeys = new Set<ItemKey>()

    for (const [property, value] of Object.entries(next)) {
      if (property === '__proto__') {
        throw new TypeError(
          'A Valtio projection cannot contain a __proto__ property.',
        )
      }

      const current = Object.hasOwn(target, property)
        ? Reflect.get(target, property)
        : undefined

      let projected: unknown = value

      if (isContainer(value)) {
        const key = Array.isArray(next)
          ? options.getArrayItemKey?.(value)
          : undefined

        if (key !== undefined) {
          if (seenKeys.has(key)) {
            throw new TypeError(
              'A Valtio projection array contains a duplicate item key.',
            )
          }

          seenKeys.add(key)
          nextKeys.set(property, key)
        }

        const previous =
          key === undefined
            ? previousKeys?.has(property)
              ? undefined
              : current
            : previousItems.get(key)

        const child =
          isContainer(previous) &&
          Array.isArray(previous) === Array.isArray(value)
            ? previous
            : proxy(Array.isArray(value) ? [] : {})

        prepare(child, value, ancestors, apply)
        projected = child
      } else if (
        (typeof value === 'object' && value !== null) ||
        typeof value === 'function'
      ) {
        throw new TypeError(
          'A Valtio projection snapshot requires plain objects, arrays, and primitives.',
        )
      }

      if (!Object.hasOwn(target, property) || !Object.is(current, projected)) {
        apply.push(() => {
          Reflect.set(target, property, projected)
        })
      }
    }

    for (const property of Object.keys(target)) {
      if (!Object.prototype.propertyIsEnumerable.call(next, property)) {
        apply.push(() => {
          Reflect.deleteProperty(target, property)
        })
      }
    }

    if (Array.isArray(next) && Array.isArray(target)) {
      const length = next.length

      if (target.length !== length) {
        apply.push(() => {
          target.length = length
        })
      }

      if (previousKeys || nextKeys.size > 0) {
        apply.push(() => {
          arrayKeys.set(target, nextKeys)
        })
      }
    }

    ancestors.delete(next)
  }
}

function isContainer(value: unknown): value is Container {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const prototype = Object.getPrototypeOf(value)

  return (
    Array.isArray(value) || prototype === Object.prototype || prototype === null
  )
}
