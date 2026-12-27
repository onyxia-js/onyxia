import { type } from 'arktype'

const scenarioId = type(/^[a-zA-Z][\w.-]*$/)
const marker = Symbol('scenario boundary')
type Operation<A extends unknown[], T> = (...args: A) => Promise<T>

/** A callable asynchronous dependency that can receive a scenario response. */
export type Boundary<A extends unknown[], T> = Operation<A, T> & { readonly [marker]: true }

/** Resources owned by one activation, shared by parent and child setup. */
export interface ScenarioContext {
  /** Aborted before teardown. Pass it to timers and transports that support cancellation. */
  readonly signal: AbortSignal
  /** Replace an operation with a result or a typed responder. Later overrides win. */
  mock<A extends unknown[], T>(
    operation: Boundary<A, T>,
    response: NoInfer<T | ((...args: A) => T | Promise<T>)>,
  ): void
  /** Register cleanup immediately after acquiring a resource. Cleanup runs in reverse order. */
  defer(cleanup: () => void | Promise<void>): void
}

/** A reusable definition. Allocate mutable fixtures inside setup. */
export interface Scenario {
  /** Stable identifier used by Gallery and app commands. */
  readonly id: string
  /** Optional display name. */
  readonly title?: string
  /** Run this definition first within the same activation. */
  readonly extends?: Scenario
  /** Install overrides and resources. Async setup must honor cancellation. */
  setup(context: ScenarioContext): void | Promise<void>
}

/** Validate a scenario definition without registering it or running setup. */
export function defineScenario(definition: Scenario): Scenario {
  if (!scenarioId.allows(definition.id)) {
    throw new Error('Invalid scenario ID')
  }

  return definition
}

function createSession(id: string) {
  const controller = new AbortController()
  const { signal } = controller
  const responses = new Map<unknown, unknown>()
  const cleanups: Array<() => void | Promise<void>> = []
  const context: ScenarioContext = {
    signal,
    mock(operation, response) {
      signal.throwIfAborted()
      if (!operation[marker]) {
        throw new Error('Expected a scenario boundary')
      }

      responses.set(operation, response)
    },
    defer(cleanup) {
      cleanups.push(cleanup)
    },
  }

  return {
    id,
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
        throw new AggregateError(errors, 'Scenario cleanup failed: ' + id)
      }
    },
  }
}

type Session = ReturnType<typeof createSession>
// Ordinary callers have no session argument. Reserve the scope through teardown so a
// late request can never fall through to a real account during a replacement.
let owner: symbol | undefined
let active: Session | undefined

/** Wrap a real async operation. Reject unconfigured calls during scenario execution. */
export function boundary<A extends unknown[], T>(
  operation: Operation<A, T>,
  name = operation.name,
): Boundary<A, T> {
  const invoke = async (...args: A): Promise<T> => {
    if (!owner) {
      return operation(...args)
    }

    const session = active

    if (!session) {
      throw new Error('Scenario transition in progress')
    }

    const { signal } = session.context

    signal.throwIfAborted()
    if (!session.responses.has(invoke)) {
      throw new Error('Unhandled boundary ' + name + ' in ' + session.id)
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

/** A catalog and the lifecycle of its active scenario. */
export interface ScenarioRuntime {
  /** Registered identifiers and display names. */
  readonly scenarios: readonly { readonly id: string; readonly title: string }[]
  /** Committed scenario ID, or null during transitions and outside scenarios. */
  readonly activeId: string | null
  /** Replace any active scenario. The caller signal cancels setup only. */
  activate(scenario: string | Scenario, signal?: AbortSignal): Promise<void>
  /** Recreate the current scenario with fresh state. */
  reset(signal?: AbortSignal): Promise<void>
  /** Abort pending work, await cleanup, then restore normal operation. */
  clear(): Promise<void>
}

/** Create a development catalog. Only one runtime may own the module's boundaries at once. */
export function createScenarioRuntime({
  scenarios,
  testBuild,
}: {
  /** Definitions available for activation. */
  scenarios: readonly Scenario[]
  /** Explicitly enable an isolated test entry compiled with production flags. */
  testBuild?: true
}): ScenarioRuntime {
  // One's headless native tests compile with production flags. Only the test entry should opt in.
  if (process.env.NODE_ENV === 'production' && !testBuild) {
    throw new Error('Scenarios require a development or test build')
  }

  const catalog = new Map<string, Scenario>()

  for (const definition of scenarios) {
    if (catalog.has(definition.id)) {
      throw new Error('Duplicate scenario: ' + definition.id)
    }

    catalog.set(definition.id, defineScenario(definition))
  }

  const token = Symbol()
  let queue = Promise.resolve()
  let pending: Session | undefined
  let generation = 0

  async function transition(definition?: Scenario, signal?: AbortSignal) {
    signal?.throwIfAborted()
    if (owner && owner !== token) {
      throw new Error('Another scenario runtime is active')
    }

    owner = token

    const revision = ++generation
    const previous = pending
    const next = definition && createSession(definition.id)

    pending = next

    const cancel = () => next?.controller.abort()

    signal?.addEventListener('abort', cancel, { once: true })

    const task = queue.then(async () => {
      const old = active

      active = undefined
      try {
        await old?.dispose()
        if (!next) {
          return
        }

        const chain = new Set<Scenario>()

        for (let item: Scenario | undefined = definition; item; item = item.extends) {
          if (chain.has(item)) {
            throw new Error('Circular scenario inheritance')
          }

          chain.add(item)
        }

        for (const item of [...chain].reverse()) {
          next.context.signal.throwIfAborted()
          await item.setup(next.context)
        }

        next.context.signal.throwIfAborted()
        active = next
      } catch (error) {
        try {
          await next?.dispose()
        } catch (cleanup) {
          throw new AggregateError([error, cleanup], 'Scenario setup and cleanup failed')
        }

        throw error
      } finally {
        signal?.removeEventListener('abort', cancel)
        if (generation === revision && !active) {
          pending = undefined
          owner = undefined
        }
      }
    })

    // A replacement can interrupt async setup, but must wait for its teardown.
    queue = task.catch(() => {})
    previous?.controller.abort()
    return task
  }

  return {
    scenarios: scenarios.map(({ id, title }) => ({ id, title: title ?? id })),
    get activeId() {
      return owner === token && active && !active.context.signal.aborted ? active.id : null
    },
    async activate(scenario, signal) {
      const id = typeof scenario === 'string' ? scenario : scenario.id
      const definition = catalog.get(id)

      if (!definition || (typeof scenario !== 'string' && definition !== scenario)) {
        throw new Error('Unknown scenario: ' + id)
      }

      return transition(definition, signal)
    },
    async reset(signal) {
      if (!pending) {
        throw new Error('No active scenario')
      }

      return transition(catalog.get(pending.id), signal)
    },
    async clear() {
      if (owner === token) {
        await transition()
      }
    },
  }
}
