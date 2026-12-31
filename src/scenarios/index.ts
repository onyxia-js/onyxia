import { type } from 'arktype'

// Leave room for the scenarios.run. prefix in a 128-character app command ID.
const scenarioId = type(/^[a-zA-Z][\w.-]{0,113}$/)
const semanticName = type(/\S/)
const marker = Symbol.for('onyxia.scenarios.boundary')
const group = Symbol.for('onyxia.scenarios.group')
const bind = Symbol.for('onyxia.scenarios.response')
type Operation<A extends unknown[], T> = (...args: A) => Promise<T>

/** A callable asynchronous dependency that can receive a scenario response. */
export type Boundary<A extends unknown[], T> = Operation<A, T> & { readonly [marker]: true }

type Methods<S> = { [K in keyof S]-?: Operation<never[], unknown> }
type Response<A extends unknown[], T> = T | ScenarioResponse<T> | ((...args: A) => T | Promise<T>)
type Overrides<S extends Methods<S>> = {
  [K in keyof S]?: Response<Parameters<S[K]>, Awaited<ReturnType<S[K]>>>
}

/** A flat adapter whose methods can be mocked individually or together. */
export type BoundaryGroup<S extends Methods<S>> = {
  readonly [group]: true
} & {
  readonly [K in keyof S]: Boundary<Parameters<S[K]>, Awaited<ReturnType<S[K]>>>
}

/** A response that gets fresh state and cancellation for each mock installation. */
export interface ScenarioResponse<T> {
  /** Bind the response to the current activation. */
  [bind](signal: AbortSignal): () => T | Promise<T>
}

/** Keep a request loading until the scenario ends. */
export function pending(): ScenarioResponse<never> {
  return { [bind]: () => () => new Promise<never>(() => {}) }
}

/** Resolve after a delay measured from each call. */
export function delay<T>(ms: number, value: T): ScenarioResponse<T> {
  if (!Number.isFinite(ms) || ms < 0) {
    throw new Error('Invalid scenario delay')
  }

  return {
    [bind]: (signal) => () =>
      new Promise<T>((resolve, reject) => {
        const abort = () => {
          clearTimeout(timer)
          reject(signal.reason)
        }

        const timer = setTimeout(() => {
          signal.removeEventListener('abort', abort)
          resolve(value)
        }, ms)

        signal.addEventListener('abort', abort, { once: true })
      }),
  }
}

/** Return successive values or throw errors, repeating the last step until reset. */
export function sequence<T>(first: T | Error, ...rest: (T | Error)[]): ScenarioResponse<T> {
  const steps = [first, ...rest]

  return {
    [bind]() {
      let index = 0

      return () => {
        const value = steps[Math.min(index++, steps.length - 1)]

        if (value instanceof Error) {
          throw value
        }

        return value as T
      }
    },
  }
}

/** Resources shared by application setup and feature setup for one activation. */
export interface ScenarioContext {
  /** ID of the scenario being prepared. */
  readonly id: string
  /** Aborted before teardown. Pass it to timers and transports that support cancellation. */
  readonly signal: AbortSignal
  /** Replace an operation with a result or a typed responder. Later overrides win. */
  mock<A extends unknown[], T>(operation: Boundary<A, T>, response: NoInfer<Response<A, T>>): void
  /** Install a partial set of responses. Each supplied method replaces its previous response. */
  mock<S extends Methods<S>>(operations: BoundaryGroup<S>, responses: NoInfer<Overrides<S>>): void
  /** Register cleanup immediately after acquiring a resource. Cleanup runs in reverse order. */
  defer(cleanup: () => void | Promise<void>): void
}

/** A reusable definition. Allocate mutable fixtures inside setup. */
export interface Scenario {
  /** Stable identifier used by Gallery and app commands. */
  readonly id: string
  /** Optional display name. */
  readonly title?: string
  /** Install overrides and resources. Async setup must honor cancellation. */
  setup(context: ScenarioContext): void | Promise<void>
}

/** Validate a scenario definition without registering it or running setup. */
export function defineScenario(definition: Scenario): Scenario {
  if (
    !scenarioId.allows(definition.id) ||
    (definition.title !== undefined && !semanticName.allows(definition.title))
  ) {
    throw new Error('Invalid scenario ID or title')
  }

  return definition
}

// Inspect descriptors so neither adapter discovery nor mock installation runs getters.
function scenarioEntries(value: unknown): [string, unknown][] {
  if (
    !value ||
    typeof value !== 'object' ||
    (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
  ) {
    throw new Error('Expected a plain scenario object')
  }

  return Reflect.ownKeys(value).map((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)

    if (
      typeof key !== 'string' ||
      !semanticName.allows(key) ||
      !descriptor?.enumerable ||
      !('value' in descriptor)
    ) {
      throw new Error('Expected named, enumerable scenario properties without accessors')
    }

    return [key, descriptor.value]
  })
}

function bindResponse(response: unknown, signal: AbortSignal) {
  return response && typeof response === 'object' && bind in response
    ? (response as ScenarioResponse<unknown>)[bind](signal)
    : response
}

function createSession(definition: Scenario) {
  const controller = new AbortController()
  const { signal } = controller
  const responses = new Map<unknown, unknown>()
  const cleanups: Array<() => void | Promise<void>> = []
  const context: ScenarioContext = {
    id: definition.id,
    signal,
    mock(operation: unknown, response: unknown) {
      signal.throwIfAborted()
      if (typeof operation === 'function' && marker in operation && operation[marker] === true) {
        responses.set(operation, bindResponse(response, signal))
        return
      }

      if (
        !operation ||
        typeof operation !== 'object' ||
        !(group in operation) ||
        operation[group] !== true
      ) {
        throw new Error('Expected a scenario boundary')
      }

      // A bad key or responder must leave earlier overrides intact.
      const batch = scenarioEntries(response).map(([key, value]) => {
        const method = Object.getOwnPropertyDescriptor(operation, key)?.value

        if (typeof method !== 'function' || !method[marker]) {
          throw new Error('Unknown scenario method: ' + key)
        }

        return [method, bindResponse(value, signal)] as const
      })

      for (const [method, bound] of batch) {
        responses.set(method, bound)
      }
    },
    defer(cleanup) {
      cleanups.push(cleanup)
    },
  }

  return {
    definition,
    controller,
    responses,
    context,
    async dispose() {
      controller.abort()

      const errors: unknown[] = []

      while (cleanups.length) {
        try {
          await cleanups.pop()!()
        } catch (error) {
          errors.push(error)
        }
      }

      responses.clear()
      if (errors.length) {
        throw new AggregateError(errors, 'Scenario cleanup failed: ' + definition.id)
      }
    },
  }
}

type Session = ReturnType<typeof createSession>

/** The latest transition and discoverable scenarios. Stable between notifications. */
export interface ScenarioSnapshot {
  /** Failed transitions keep boundaries blocked until clear or replacement. */
  readonly status: 'idle' | 'activating' | 'active' | 'clearing' | 'failed'
  /** Target definition, or the previous definition during teardown. */
  readonly id: string | null
  /** Cause of a failed transition. */
  readonly error?: unknown
  /** Registered choices, independent of direct activation. */
  readonly scenarios: readonly { readonly id: string; readonly title: string }[]
}

/** Application resources acquired before each feature setup. */
export interface ScenarioConfig {
  /** Prepare a fresh account, cache or other application state. */
  setup?(context: ScenarioContext): void | Promise<void>
  /** Only for isolated test entries compiled with production flags. */
  testBuild?: true
}

function createStore() {
  return {
    catalog: new Map<string, Scenario>(),
    listeners: new Set<() => void>(),
    snapshot: Object.freeze({
      status: 'idle',
      id: null,
      scenarios: Object.freeze([]),
    }) as ScenarioSnapshot,
    config: undefined as ScenarioConfig | undefined,
    session: undefined as Session | undefined,
    queue: Promise.resolve(),
    revision: 0,
  }
}

// All copies in a JS realm intercept the same calls, including after a module reload.
const key = Symbol.for('onyxia.scenarios')
const root = globalThis as typeof globalThis & { [key]?: ReturnType<typeof createStore> }
const store = (root[key] ??= createStore())

function notify() {
  for (const listener of [...store.listeners]) {
    try {
      listener()
    } catch (error) {
      // Observer failures cannot undo a committed activation.
      console.error(error)
    }
  }
}

/** Read the lifecycle and catalog, including from useSyncExternalStore. */
export function getScenarioSnapshot(): ScenarioSnapshot {
  return store.snapshot
}

/** Subscribe to lifecycle or catalog changes. Returns the unsubscribe function. */
export function subscribeScenarios(listener: () => void) {
  store.listeners.add(listener)
  return () => {
    store.listeners.delete(listener)
  }
}

/** Install application setup once. Disposal affects future activations. */
export function configureScenarios(config: ScenarioConfig) {
  if (store.config) {
    throw new Error('Scenario setup already configured')
  }

  const installed = { ...config }

  store.config = installed
  return {
    dispose() {
      if (store.config === installed) {
        store.config = undefined
      }
    },
  }
}

function requireDevelopment() {
  if (process.env.NODE_ENV === 'production' && !store.config?.testBuild) {
    throw new Error('Scenarios require a development or test build')
  }
}

/** List registered IDs and display titles without exposing setup functions. */
export function listScenarios() {
  return store.snapshot.scenarios
}

function refreshCatalog() {
  const scenarios = Array.from(store.catalog.values(), ({ id, title }) =>
    Object.freeze({ id, title: title ?? id }),
  )

  store.snapshot = Object.freeze({ ...store.snapshot, scenarios: Object.freeze(scenarios) })
}

/**
 * Add definitions for discovery and activation by ID. Use `dispose()` to unregister only,
 * or `disposeAndClearOwned()` to also tear down a session using one of these exact objects.
 */
export function registerScenarios(definitions: readonly Scenario[]) {
  requireDevelopment()

  const added = new Map<string, Scenario>()

  for (const definition of definitions) {
    const { id } = defineScenario(definition)

    if (store.catalog.has(id) || added.has(id)) {
      throw new Error('Duplicate scenario: ' + id)
    }

    added.set(id, definition)
  }

  for (const [id, definition] of added) {
    store.catalog.set(id, definition)
  }

  refreshCatalog()
  notify()

  function unregister(clearOwned: boolean) {
    if (!added.size) {
      return
    }

    const definition = store.session?.definition
    const owned = clearOwned && definition && added.get(definition.id) === definition

    for (const id of added.keys()) {
      store.catalog.delete(id)
    }

    added.clear()
    refreshCatalog()
    if (owned) {
      // Notify with the clearing transition so listeners can safely start a replacement.
      return transition()
    }

    notify()
  }

  return {
    /** Remove the definitions without interrupting the current session. */
    dispose() {
      unregister(false)
    },
    /** Unregister and await cleanup if the current setup or active session uses a registered definition. */
    async disposeAndClearOwned() {
      await unregister(true)
    },
  }
}

/** Wrap a real async operation. Reject unconfigured calls during scenario execution. */
export function boundary<A extends unknown[], T>(
  name: string,
  operation: Operation<A, T>,
): Boundary<A, T>

/** Wrap a plain object of async methods once. Names use the supplied prefix and method key. */
export function boundary<S extends Methods<S>>(
  name: string,
  operations: S extends Function
    ? never
    : keyof S extends never
      ? never
      : keyof S extends string
        ? S
        : never,
): BoundaryGroup<S>

export function boundary(name: string, operation: Operation<never[], unknown> | object) {
  if (!semanticName.allows(name)) {
    throw new Error('A scenario boundary requires a name')
  }

  if (typeof operation === 'function') {
    return wrap(name, operation as Operation<never[], unknown>)
  }

  const methods = scenarioEntries(operation)

  if (!methods.length) {
    throw new Error('A scenario boundary requires at least one method')
  }

  const wrapped = Object.fromEntries(
    methods.map(([key, method]) => {
      const path = name + '.' + key

      if (typeof method !== 'function') {
        throw new Error('Expected a scenario method: ' + path)
      }

      return [key, wrap(path, method.bind(operation))]
    }),
  )

  Object.defineProperty(wrapped, group, { value: true })
  return Object.freeze(wrapped)
}

function wrap<A extends unknown[], T>(name: string, operation: Operation<A, T>): Boundary<A, T> {
  const invoke = async (...args: A): Promise<T> => {
    if (store.snapshot.status === 'idle') {
      return operation(...args)
    }

    const session = store.session

    if (!session || store.snapshot.status !== 'active') {
      throw new Error('Blocked boundary ' + name + ' while scenario is ' + store.snapshot.status)
    }

    const { signal } = session.context

    signal.throwIfAborted()
    if (!session.responses.has(invoke)) {
      throw new Error('Unhandled boundary ' + name + ' in ' + session.definition.id)
    }

    const response = session.responses.get(invoke)

    if (typeof response !== 'function') {
      return response as T
    }

    return new Promise<T>((resolve, reject) => {
      const abort = () => reject(signal.reason)

      signal.addEventListener('abort', abort, { once: true })

      const run = async () => {
        try {
          resolve(await response(...args))
        } catch (error) {
          reject(error)
        } finally {
          signal.removeEventListener('abort', abort)
        }
      }

      void run()
    })
  }

  return Object.assign(invoke, { [marker]: true as const })
}

// Abort immediately, but serialize teardown before the next setup touches shared app state.
async function transition(definition?: Scenario, signal?: AbortSignal) {
  signal?.throwIfAborted()

  const previous = store.session
  const next = definition && createSession(definition)
  const id = definition?.id ?? store.snapshot.id
  const revision = ++store.revision
  const setup = store.config?.setup
  const cancel = () => next?.controller.abort()

  signal?.addEventListener('abort', cancel, { once: true })
  store.session = next

  function update(status: ScenarioSnapshot['status'], error?: unknown) {
    if (revision === store.revision) {
      store.snapshot = Object.freeze({
        status,
        id: status === 'idle' ? null : id,
        scenarios: listScenarios(),
        ...(status === 'failed' ? { error } : {}),
      })

      notify()
    }
  }

  const task = store.queue.then(async () => {
    try {
      await previous?.dispose()
      if (next) {
        const { context } = next

        context.signal.throwIfAborted()
        if (setup) {
          await setup(context)
        }

        context.signal.throwIfAborted()
        await next.definition.setup(context)
        context.signal.throwIfAborted()
      }

      signal?.removeEventListener('abort', cancel)
      update(next ? 'active' : 'idle')
    } catch (error) {
      signal?.removeEventListener('abort', cancel)
      try {
        await next?.dispose()
      } catch (cleanup) {
        error = new AggregateError([error, cleanup], 'Scenario setup and cleanup failed')
      }

      if (revision === store.revision) {
        store.session = undefined
      }

      update('failed', error)
      throw error
    }
  })

  store.queue = task.catch(() => {})
  update(next ? 'activating' : 'clearing')
  previous?.controller.abort()
  return task
}

/** Activate a definition directly or select a registered ID. The signal cancels setup only. */
export async function activateScenario(scenario: Scenario | string, signal?: AbortSignal) {
  requireDevelopment()

  const definition =
    typeof scenario === 'string' ? store.catalog.get(scenario) : defineScenario(scenario)

  if (!definition) {
    throw new Error('Unknown scenario: ' + scenario)
  }

  return transition(definition, signal)
}

/** Recreate the current scenario and its application resources from scratch. */
export async function resetScenario(signal?: AbortSignal) {
  if (!store.session) {
    throw new Error('No active scenario')
  }

  return activateScenario(store.session.definition, signal)
}

/** Abort pending work and release all resources before restoring live operations. */
export async function clearScenario() {
  if (store.snapshot.status !== 'idle') {
    await transition()
  }
}
