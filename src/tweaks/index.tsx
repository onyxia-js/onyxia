import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useSyncExternalStore,
} from 'react'

/** The primitive values supported by a tweak. */
export type TweakValue = number | string | boolean

/** The editor control and optional limits for a tweak. */
export type TweakInput =
  | { type: 'number'; min?: number; max?: number; step?: number }
  | { type: 'boolean' }
  | { type: 'string' }
  | { type: 'color' }
  | { type: 'select'; options: readonly (string | number)[] }

/** Display metadata and editor settings for a tweak. */
export interface TweakOptions {
  /** Label shared by mounted instances with the same group and name. */
  name?: string
  /** Section label for the editor. */
  group?: string
  /** Explicit editor settings. Defaults to the value's primitive type. */
  input?: TweakInput
}

type Widen<T> = T extends string ? string : T extends number ? number : boolean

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
        (typeof value === 'string' || typeof value === 'number') &&
        input.options.includes(value)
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
    default:
      return typeof value === input.type
  }
}

/** Create an isolated tweak store for a development app or preview. */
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

      if (
        !mounted ||
        !Array.from(mounted).every((entry) => accepts(entry, value))
      ) {
        return false
      }

      if (!Object.is(overrides.get(id), value)) {
        overrides.set(id, value)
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

/** Enable live tweaks for descendant components using an explicit app-local store. */
export function TweakProvider({ store, children }: TweakProviderProps) {
  return (
    <TweakContext.Provider value={store ? (stores.get(store) ?? null) : null}>
      {children}
    </TweakContext.Provider>
  )
}

/** Mark a value as live-tweakable inside a development tweak scope. */
export function useTweak<T extends TweakValue>(
  value: T,
  options?: TweakOptions,
): Widen<T>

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
  const key =
    id ?? (name === undefined ? instance : JSON.stringify([group, name]))

  const inferred =
    typeof value === 'string' && hexColor.test(value) ? 'color' : typeof value

  const inputKey = JSON.stringify(options?.input ?? { type: inferred })
  const override = useSyncExternalStore(
    store?.subscribe ?? subscribeToNothing,
    () => store?.override(key),
    noOverride,
  )

  useEffect(
    () =>
      store?.mount({
        id: key,
        name: name ?? String(value),
        group,
        input: JSON.parse(inputKey) as TweakInput,
        value,
      }),
    [store, key, name, group, inputKey, value],
  )

  return (typeof override === typeof value ? override : value) as Widen<T>
}
