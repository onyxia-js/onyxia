import type { AppCommandFields } from 'onyxia/app-commands/schema.js'

/** Platforms an action may target. */
export type AppCommandPlatform = 'web' | 'ios' | 'android' | 'macos' | 'linux' | 'windows'

/** Disclosed categories of changes an action can make. */
export interface AppCommandEffects {
  /** Plain-language description of the action's side effects. */
  summary: string
  /** Whether it changes authentication. */
  auth?: boolean
  /** Whether it navigates. */
  navigation?: boolean
  /** Whether it changes app state. */
  appState?: boolean
  /** Whether it injects test data. */
  testData?: boolean
  /** Whether it affects services outside the app. */
  externalEffects?: boolean
}

/** Conditions that determine whether an action is available. */
export interface AppCommandAvailability {
  /** Allowed platforms. Omit to allow all platforms. */
  platforms?: AppCommandPlatform[]
  /** Handler readiness. For a route-owned action this is checked after the handler mounts. */
  ready?: boolean | (() => { ready: boolean; reason?: string } | boolean)
  /** Description of the conditions that make the action available. */
  readyWhen?: string
}

/** Execution policy declared by an action. */
export interface AppCommandExecution {
  /** Serialized actions share one queue. Overlapping actions bypass it. */
  concurrency?: 'serialized' | 'overlap'
  /** Whether a caller's abort signal can cancel the action. */
  cancellable?: boolean
  /** Whether repeating an uncertain invocation is safe. */
  retryable?: boolean
  /** Deadline in milliseconds. Defaults to 30 seconds. */
  timeoutMs?: number
}

/** Services passed to an action or effect handler. */
export interface AppCommandContext {
  /** Signals cancellation, deadline expiry, or the handler being detached. */
  signal: AbortSignal
  /** Correlation ID for this invocation. */
  requestId: string
  /** Record a side effect that already occurred. */
  reportPartialEffect(effect: string): void
}

/** Contract and implementation of an action. */
export interface AppCommandSpec {
  /** Stable machine identity, for example "fixtures.set-counter". */
  id: string
  /** Display title. */
  title: string
  /** Include in useAppCommandPalette when callable without input. Defaults to false. */
  palette?: boolean
  /** Optional section in DevTools. */
  group?: string
  /** When to use the action and what success means. May be stripped in production. */
  description?: string
  /** Input field contract. */
  input?: AppCommandFields
  /** Result field contract. */
  result?: AppCommandFields
  /** Changes the action can make. May be stripped in production. */
  effects?: AppCommandEffects
  /** Conditions checked before dispatch. */
  availability?: AppCommandAvailability
  /** Concurrency, cancellation, retry, and deadline metadata. */
  execution?: AppCommandExecution
  /** Route to open when the action's owning screen is not mounted. */
  route?: string | ((input: Record<string, unknown>) => string)
  /** Execute with validated input. The awaited result is validated on return. */
  run(input: Record<string, unknown>, context: AppCommandContext): unknown
}

/** Lifetime handle for an action registration. */
export interface AppCommandHandle {
  /** Remove the registration. Safe to call more than once. */
  dispose(): void
}

/** Action contract without its implementation. */
export type AppCommandDeclaration = Omit<AppCommandSpec, 'run'>

/** Handler shared by actions and effects. */
export type AppCommandRun = AppCommandSpec['run']

/** Effect contract. Effects return a fixed handler count. */
export type EffectDeclaration = Omit<AppCommandDeclaration, 'result'>

/** Handle for an action declared independently of its handlers. */
export interface AppCommandDefinition extends AppCommandHandle {
  /** Stable action ID. */
  readonly id: string
  /** Discriminates an action from a broadcast effect. */
  readonly kind: 'action'
}

/** Handle for a broadcast effect. */
export interface EffectDefinition extends AppCommandHandle {
  /** Stable effect ID. */
  readonly id: string
  /** Discriminates a broadcast effect from an action. */
  readonly kind: 'effect'
}

/** Outcome of one handler selected at dispatch time. */
export interface AppCommandHandlerOutcome {
  /** Position of the handler in attachment order. */
  handler: number
  /** Optional label supplied by its owner. */
  label?: string
  /** Current or final handler status. */
  status: 'not-run' | 'succeeded' | 'failed' | 'cancelled'
}

/** A captured handler error. */
export interface AppCommandFailure {
  /** Position in attachment order. */
  handler: number
  /** Optional label supplied by its owner. */
  label?: string
  /** Error name. */
  name: string
  /** Error message. */
  message: string
  /** Stack trace, if supplied by the error. */
  stack?: string
}

/** Options for an attached handler. */
export interface AppCommandHandlerOptions {
  /** Static owner label shown in diagnostics. */
  label?: string
}

/** An app router's response to a development navigation request. */
export type AppCommandNavigationResult =
  | { ok: true; route: string | null }
  | {
      ok: false
      code: 'navigation_blocked' | 'navigation_failed'
      status: string
      message: string
    }

/** Router integration used by actions that declare a route. */
export interface AppCommandNavigator {
  /** Navigate to the route and resolve when the router reports an outcome. */
  navigate(url: string, signal: AbortSignal): Promise<AppCommandNavigationResult>
  /** Return the current route if the router has a location. */
  location(): { route: string | null; modal: boolean } | undefined
  /** Subscribe to changes in the router location. */
  subscribe(listener: () => void): () => void
}

/** Failure carrying a router-specific code. */
export class AppCommandNavigationError extends Error {
  /** Reason navigation stopped. */
  readonly code: 'navigation_blocked' | 'navigation_failed'

  /** Describe a blocked or failed navigation. */
  constructor(code: AppCommandNavigationError['code'], message: string) {
    super(message)
    this.name = 'AppCommandNavigationError'
    this.code = code
  }
}

/** Snapshot of a discoverable action or effect. */
export interface AppCommandInfo {
  /** Stable ID. */
  id: string
  /** Display title. */
  title: string
  /** Section label. */
  group?: string
  /** Usage description, when present in the build. */
  description?: string
  /** Input contract. */
  input: AppCommandFields | undefined
  /** Result contract. */
  result: AppCommandFields | undefined
  /** Disclosed side effects, including navigation inferred from a route. */
  effects?: Partial<AppCommandEffects>
  /** Whether dispatch can begin with valid input, including any required navigation. */
  availability: {
    /** Conditions that make the action ready. */
    readyWhen?: string
    /** Platforms the action supports. */
    platforms?: AppCommandPlatform[]
  } & (
    | {
        /** Dispatch can begin. */
        ready: true
        /** Present only when dispatch must navigate to mount the handler. */
        route?: { url: string } | { fromInput: true }
      }
    | {
        /** Dispatch is blocked. */
        ready: false
        /** Reason dispatch cannot begin. */
        reason: string
      }
  )
  /** Declared execution policy. */
  execution: AppCommandExecution | undefined
}

/** Options passed by an in-process action caller. */
export interface AppCommandInvocationOptions {
  /** Signal used to cancel an action that opts in to caller cancellation. */
  signal?: AbortSignal
  /** Reject calls made against an older registry revision. */
  registryRevision?: number
}

/** Confirmed result of an in-process action invocation. */
export interface AppCommandOutcome {
  /** Correlation ID also visible to the handler. */
  requestId: string
  /** Final invocation status. */
  status: 'succeeded' | 'failed' | 'cancelled'
  /** Validated action result or broadcast handler count. */
  result?: Record<string, unknown>
  /** Failure code, message, and any handler-level failures. */
  error?: {
    /** Machine-readable failure code. */
    code: string
    /** Human-readable reason. */
    message: string
    /** Failures reported by the handlers. */
    failures?: AppCommandFailure[]
  }
  /** Reported changes that may remain after execution. */
  partialEffects?: string[]
  /** Outcome of each selected handler. */
  handlers?: AppCommandHandlerOutcome[]
  /** ISO timestamp at outcome time. */
  completedAt: string
}
