import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useMemo,
  useSyncExternalStore,
} from 'react'

import { type CubicBezier, cubicBezier, sameCubicBezier } from 'onyxia/controls/easing-value.js'

import {
  springParameters,
  type SpringParameters,
  sameSpringParameters,
} from 'onyxia/controls/spring-value.js'

import {
  xyAxis,
  xyPoint,
  sameXYPoint,
  withinAxis,
  type XYAxis,
  type XYPoint,
} from 'onyxia/controls/xy-value.js'

/** Values supported by a tweak, including coordinates, easing curves, and spring parameters. */
export type TweakValue = number | string | boolean | XYPoint | CubicBezier | SpringParameters

/** The editor control and optional limits for a tweak. */
export type TweakInput =
  | { type: 'number'; min?: number; max?: number; step?: number }
  | { type: 'boolean' }
  | { type: 'string' }
  | { type: 'color' }
  | { type: 'select'; options: readonly (string | number)[] }
  | { type: 'xy'; xAxis: XYAxis; yAxis: XYAxis }
  | { type: 'easing' }
  | { type: 'spring' }

/** Display metadata and editor settings for a tweak. */
export interface TweakOptions {
  /** Label shared by mounted instances with the same group and name. */
  name?: string
  /** Section label for the editor. */
  group?: string
  /** Explicit editor settings. Defaults to an editor inferred from the value. */
  input?: TweakInput
}

type Widen<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends CubicBezier
        ? CubicBezier
        : T extends SpringParameters
          ? SpringParameters
          : XYPoint

/** Metadata and current value for a mounted tweak. */
export interface TweakEntry {
  /** Identity used by the store to address this tweak. */
  id: string
  /** Editor label. */
  name: string
  /** Editor section label, when provided. */
  group?: string
  /** Editor control settings. */
  input: TweakInput
  /** Baseline value reported by the first mounted owner. */
  value: TweakValue
  /** Current override, or null when the baseline applies. */
  override: TweakValue | null
}

/** App-local store for mounted tweaks and their live overrides. */
export interface TweakStore {
  /** Return the current mounted entries. */
  entries(): readonly TweakEntry[]
  /** Subscribe to entry and override changes. */
  subscribe(listener: () => void): () => void
  /** Preview a type-compatible value. Returns false for invalid edits. */
  set(id: string, value: TweakValue): boolean
  /** Discard the override for one entry or for all entries. */
  revert(id?: string): void
}

type InternalStore = TweakStore & {
  mount(entry: Omit<TweakEntry, 'override'>): () => void
  override(id: string): TweakValue | undefined
}

const hexColor = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i
const stores = new WeakMap<TweakStore, InternalStore>()
const TweakContext = createContext<InternalStore | null>(null)
const subscribeToNothing = () => () => {}
const noOverride = () => undefined

function accepts(entry: Omit<TweakEntry, 'override'>, value: TweakValue) {
  if (typeof value !== typeof entry.value) {
    return false
  }

  const { input } = entry

  switch (input.type) {
    case 'select':
      return (
        (typeof value === 'string' || typeof value === 'number') && input.options.includes(value)
      )
    case 'number':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        (input.min === undefined || value >= input.min) &&
        (input.max === undefined || value <= input.max)
      )
    case 'color':
      return typeof value === 'string' && hexColor.test(value)
    case 'xy':
      return (
        xyPoint.allows(entry.value) &&
        xyPoint.allows(value) &&
        xyAxis.allows(input.xAxis) &&
        xyAxis.allows(input.yAxis) &&
        withinAxis(value.x, input.xAxis) &&
        withinAxis(value.y, input.yAxis)
      )
    case 'easing':
      return cubicBezier.allows(entry.value) && cubicBezier.allows(value)
    case 'spring':
      return springParameters.allows(entry.value) && springParameters.allows(value)
    default:
      return typeof value === input.type
  }
}

/**
 * Create an isolated tweak store for a development app or preview.
 *
 * @featured
 */
export function createTweakStore(): TweakStore {
  const owners = new Map<string, Set<Omit<TweakEntry, 'override'>>>()
  const overrides = new Map<string, TweakValue>()
  const listeners = new Set<() => void>()
  let entries: TweakEntry[] = []

  function publish() {
    entries = []
    for (const [id, mounted] of owners) {
      const first = mounted.values().next().value

      if (first) {
        entries.push({ ...first, override: overrides.get(id) ?? null })
      }
    }

    for (const listener of listeners) {
      listener()
    }
  }

  const store: InternalStore = {
    entries: () => entries,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(id, value) {
      const mounted = owners.get(id)

      if (!mounted || !Array.from(mounted).every((entry) => accepts(entry, value))) {
        return false
      }

      const previous = overrides.get(id)
      const unchanged =
        Object.is(previous, value) ||
        (xyPoint.allows(value) && xyPoint.allows(previous) && sameXYPoint(previous, value)) ||
        (cubicBezier.allows(value) &&
          cubicBezier.allows(previous) &&
          sameCubicBezier(previous, value)) ||
        (springParameters.allows(value) &&
          springParameters.allows(previous) &&
          sameSpringParameters(previous, value))

      if (!unchanged) {
        overrides.set(
          id,
          typeof value !== 'object'
            ? value
            : cubicBezier.allows(value)
              ? Object.freeze([...value] as const)
              : Object.freeze({ ...value }),
        )

        publish()
      }

      return true
    },
    revert(id) {
      if (id !== undefined) {
        if (overrides.delete(id)) {
          publish()
        }
      } else if (overrides.size) {
        overrides.clear()
        publish()
      }
    },
    mount(entry) {
      const mounted = owners.get(entry.id) ?? new Set()

      owners.set(entry.id, mounted)
      mounted.add(entry)

      const previous = overrides.get(entry.id)

      if (previous !== undefined && !accepts(entry, previous)) {
        overrides.delete(entry.id)
      }

      publish()

      return () => {
        if (!mounted.delete(entry)) {
          return
        }

        if (!mounted.size) {
          owners.delete(entry.id)
        }

        publish()
      }
    },
    override: (id) => overrides.get(id),
  }

  stores.set(store, store)
  return store
}

/** Props for a development tweak scope. */
export interface TweakProviderProps {
  /** Scope created by createTweakStore. Pass null to disable edits. */
  store: TweakStore | null
  /** Components that can register live tweaks. */
  children?: ReactNode
}

/**
 * Enable live tweaks for descendant components using an explicit app-local store.
 *
 * @featured
 */
export function TweakProvider({ store, children }: TweakProviderProps) {
  return (
    <TweakContext.Provider value={store ? (stores.get(store) ?? null) : null}>
      {children}
    </TweakContext.Provider>
  )
}

/**
 * Mark a value as live-tweakable inside a development tweak scope.
 *
 * @featured
 */
export function useTweak<T extends TweakValue>(value: T, options?: TweakOptions): Widen<T>

/** Supply a stable call-site ID when instrumenting tweak calls. */
export function useTweak<T extends TweakValue>(
  value: T,
  options: TweakOptions | undefined,
  id: string,
): Widen<T>

export function useTweak<T extends TweakValue>(
  value: T,
  options?: TweakOptions,
  id?: string,
): Widen<T> {
  const store = useContext(TweakContext)
  const instance = useId()
  const { name, group } = options ?? {}
  const key = id ?? (name === undefined ? instance : JSON.stringify([group, name]))

  const primitive = typeof value === 'object' ? undefined : value
  const structured =
    typeof value === 'object'
      ? JSON.stringify(
          'x' in value
            ? { x: value.x, y: value.y }
            : 'stiffness' in value
              ? { stiffness: value.stiffness, damping: value.damping }
              : value,
        )
      : ''

  // Inline points and curves should stay mounted while a component rerenders.
  const baseline = useMemo(
    () =>
      primitive ??
      Object.freeze(JSON.parse(structured) as XYPoint | CubicBezier | SpringParameters),
    [primitive, structured],
  )

  const scalarType =
    typeof primitive === 'number'
      ? 'number'
      : typeof primitive === 'boolean'
        ? 'boolean'
        : typeof primitive === 'string' && hexColor.test(primitive)
          ? 'color'
          : 'string'

  const inferred: TweakInput = cubicBezier.allows(baseline)
    ? { type: 'easing' }
    : xyPoint.allows(baseline)
      ? {
          type: 'xy',
          xAxis: { min: Math.min(0, baseline.x), max: Math.max(1, baseline.x) },
          yAxis: { min: Math.min(0, baseline.y), max: Math.max(1, baseline.y) },
        }
      : springParameters.allows(baseline)
        ? { type: 'spring' }
        : { type: scalarType }

  const inputKey = JSON.stringify(options?.input ?? inferred)
  const override = useSyncExternalStore(
    store?.subscribe ?? subscribeToNothing,
    () => store?.override(key),
    noOverride,
  )

  useEffect(
    () =>
      store?.mount({
        id: key,
        name:
          name ??
          (cubicBezier.allows(baseline)
            ? 'Easing'
            : xyPoint.allows(baseline)
              ? 'Position'
              : springParameters.allows(baseline)
                ? 'Spring'
                : String(baseline)),
        group,
        input: JSON.parse(inputKey) as TweakInput,
        value: baseline,
      }),
    [store, key, name, group, inputKey, baseline],
  )

  return (
    typeof override === typeof value &&
    Array.isArray(override) === Array.isArray(value) &&
    springParameters.allows(override) === springParameters.allows(baseline)
      ? override
      : value
  ) as Widen<T>
}
