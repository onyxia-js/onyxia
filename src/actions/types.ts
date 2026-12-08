import type { DevActionFields } from "./schema.js";

/** Platforms a development action may target. */
export type DevPlatform =
  | "web"
  | "ios"
  | "android"
  | "macos"
  | "linux"
  | "windows";

/** Disclosed categories of changes an action can make. */
export interface DevActionEffects {
  /** Plain-language description of the action's side effects. */
  summary: string;
  /** Whether it changes authentication. */
  auth?: boolean;
  /** Whether it navigates. */
  navigation?: boolean;
  /** Whether it changes app state. */
  appState?: boolean;
  /** Whether it injects test data. */
  testData?: boolean;
  /** Whether it affects services outside the app. */
  externalEffects?: boolean;
}

/** Conditions that determine whether a development action is available. */
export interface DevActionAvailability {
  /** Allowed platforms. Omit to allow all platforms. */
  platforms?: DevPlatform[];
  /** Live availability, evaluated when listing or invoking the action. */
  ready?: boolean | (() => { ready: boolean; reason?: string } | boolean);
  /** Description of the conditions that make the action available. */
  readyWhen?: string;
}

/** Execution policy declared by a development action. */
export interface DevActionExecution {
  /** Serialized actions share one queue. Overlapping actions bypass it. */
  concurrency?: "serialized" | "overlap";
  /** Whether a caller's abort signal can cancel the action. */
  cancellable?: boolean;
  /** Whether repeating an uncertain invocation is safe. */
  retryable?: boolean;
  /** Deadline in milliseconds. Defaults to 30 seconds. */
  timeoutMs?: number;
}

/** Services passed to a development action or effect handler. */
export interface DevActionContext {
  /** Signals cancellation, deadline expiry, or the handler being detached. */
  signal: AbortSignal;
  /** Correlation ID for this invocation. */
  requestId: string;
  /** Record a side effect that already occurred. */
  reportPartialEffect(effect: string): void;
}

/** Contract and implementation of a development action. */
export interface DevActionSpec {
  /** Stable machine identity, for example "fixtures.set-counter". */
  id: string;
  /** Display title. */
  title: string;
  /** Optional section in DevTools. */
  group?: string;
  /** When to use the action and what success means. */
  description: string;
  /** Input field contract. */
  input?: DevActionFields;
  /** Result field contract. */
  result?: DevActionFields;
  /** Changes the action can make. */
  effects: DevActionEffects;
  /** Conditions checked before dispatch. */
  availability?: DevActionAvailability;
  /** Concurrency, cancellation, retry, and deadline metadata. */
  execution?: DevActionExecution;
  /** Route to open when the action's owning screen is not mounted. */
  route?: string | ((input: Record<string, unknown>) => string);
  /** Execute with validated input. The awaited result is validated on return. */
  run(input: Record<string, unknown>, context: DevActionContext): unknown;
}

/** Lifetime handle for a development action registration. */
export interface DevActionHandle {
  /** Remove the registration. Safe to call more than once. */
  dispose(): void;
}

/** Action contract without its implementation. */
export type DevActionDeclaration = Omit<DevActionSpec, "run">;

/** Handler shared by development actions and effects. */
export type DevActionRun = DevActionSpec["run"];

/** Effect contract. Effects return a fixed handler count. */
export type DevEffectDeclaration = Omit<DevActionDeclaration, "result">;

/** Handle for an action declared independently of its handlers. */
export interface DevActionDefinition extends DevActionHandle {
  /** Stable action ID. */
  readonly id: string;
  /** Discriminates an action from a broadcast effect. */
  readonly kind: "action";
}

/** Handle for a broadcast effect. */
export interface DevEffectDefinition extends DevActionHandle {
  /** Stable effect ID. */
  readonly id: string;
  /** Discriminates a broadcast effect from an action. */
  readonly kind: "effect";
}

/** Outcome of one handler selected at dispatch time. */
export interface DevActionHandlerOutcome {
  /** Position of the handler in attachment order. */
  handler: number;
  /** Optional label supplied by its owner. */
  label?: string;
  /** Current or final handler status. */
  status: "not-run" | "succeeded" | "failed" | "cancelled";
}

/** A captured handler error. */
export interface DevActionFailure {
  /** Position in attachment order. */
  handler: number;
  /** Optional label supplied by its owner. */
  label?: string;
  /** Error name. */
  name: string;
  /** Error message. */
  message: string;
  /** Stack trace, if supplied by the error. */
  stack?: string;
}

/** A readiness owner that can report and await work after a handler runs. */
export interface DevActionReadiness {
  /** Current diagnostic snapshot for this owner's work. */
  snapshot(): unknown;
  /** Wait for registered work to finish before reporting success. */
  wait(options: {
    /** Cancel this wait. */
    signal: AbortSignal;
    /** Upper bound for the wait, in milliseconds. */
    timeoutMs: number;
    /** Include in-flight background work. */
    includeBackground: boolean;
  }): Promise<unknown>;
}

/** Options for an attached handler. */
export interface DevActionHandlerOptions {
  /** Static owner label shown in diagnostics. */
  label?: string;
  /** Readiness owner to await after execution. */
  readiness?: DevActionReadiness;
}

/** An app router's response to a development navigation request. */
export type DevNavigationResult =
  | { ok: true; route: string | null }
  | {
      ok: false;
      code: "navigation_blocked" | "navigation_failed";
      status: string;
      message: string;
    };

/** Router integration used by actions that declare a route. */
export interface DevActionNavigator {
  /** Navigate to the route and resolve when the router reports an outcome. */
  navigate(url: string, signal: AbortSignal): Promise<DevNavigationResult>;
  /** Return the current route if the router has a location. */
  location(): { route: string | null; modal: boolean } | undefined;
  /** Subscribe to changes in the router location. */
  subscribe(listener: () => void): () => void;
}

/** Failure carrying a router-specific code. */
export class DevNavigationError extends Error {
  /** Reason navigation stopped. */
  readonly code: "navigation_blocked" | "navigation_failed";

  /** Describe a blocked or failed navigation. */
  constructor(code: DevNavigationError["code"], message: string) {
    super(message);
    this.name = "DevNavigationError";
    this.code = code;
  }
}

/** Snapshot of a discoverable action or effect. */
export interface DevActionInfo {
  /** Stable ID. */
  id: string;
  /** Display title. */
  title: string;
  /** Section label. */
  group?: string;
  /** Usage description. */
  description: string;
  /** Input contract. */
  input: DevActionFields | undefined;
  /** Result contract. */
  result: DevActionFields | undefined;
  /** Disclosed side effects. */
  effects: DevActionEffects;
  /** Current availability and routing metadata. */
  availability: {
    /** Whether a handler can run now. */
    ready: boolean;
    /** Reason the handler is unavailable. */
    reason?: string;
    /** Route or input-derived route marker. */
    route?: { url: string } | { fromInput: true };
    /** Conditions that make the action ready. */
    readyWhen?: string;
    /** Platforms the action supports. */
    platforms?: DevPlatform[];
  };
  /** Diagnostic snapshots from the selected handlers. */
  readiness?: unknown[];
  /** Declared execution policy. */
  execution: DevActionExecution | undefined;
}

/** Options passed by an in-process action caller. */
export interface DevActionInvocationOptions {
  /** Signal used to cancel an action that opts in to caller cancellation. */
  signal?: AbortSignal;
  /** Reject calls made against an older registry revision. */
  registryRevision?: number;
}

/** Confirmed result of an in-process action invocation. */
export interface DevActionOutcome {
  /** Correlation ID also visible to the handler. */
  requestId: string;
  /** Final invocation status. */
  status: "succeeded" | "failed" | "cancelled";
  /** Validated action result or broadcast handler count. */
  result?: Record<string, unknown>;
  /** Failure code, message, and any handler-level failures. */
  error?: {
    /** Machine-readable failure code. */
    code: string;
    /** Human-readable reason. */
    message: string;
    /** Failures reported by the handlers. */
    failures?: DevActionFailure[];
  };
  /** Reported changes that may remain after execution. */
  partialEffects?: string[];
  /** Outcome of each selected handler. */
  handlers?: DevActionHandlerOutcome[];
  /** Readiness snapshots collected after execution. */
  readiness?: unknown[];
  /** ISO timestamp at outcome time. */
  completedAt: string;
}
