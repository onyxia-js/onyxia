import { One } from "one";
import {
  type DevActionFields,
  validateActionDeclaration,
  validateActionInput,
  validateActionOutput,
} from "./schema.js";
import {
  type DevActionDeclaration,
  type DevActionDefinition,
  type DevActionFailure,
  type DevActionHandle,
  type DevActionHandlerOptions,
  type DevActionHandlerOutcome,
  type DevActionInfo,
  type DevActionInvocationOptions,
  type DevActionNavigator,
  type DevActionOutcome,
  type DevActionRun,
  type DevActionSpec,
  type DevEffectDeclaration,
  type DevEffectDefinition,
  DevNavigationError,
} from "./types.js";

type Definition = DevActionDefinition | DevEffectDefinition;
type Kind = Definition["kind"];
type Owner = { spec: DevActionDeclaration; key: string };
type Entry = { kind: Kind; spec: DevActionDeclaration; owners?: Owner[] };
type Handler = DevActionHandlerOptions & {
  kind: Kind;
  run: DevActionRun;
  active: Set<AbortController>;
};

const registryKey = Symbol.for("onyxia.dev-actions");
const realm = globalThis as typeof globalThis & {
  [registryKey]?: ReturnType<typeof createRegistry>;
};
function createRegistry() {
  return {
    entries: new Map<string, Entry>(),
    handlers: new Map<string, Handler[]>(),
    navigators: [] as { value: DevActionNavigator | undefined }[],
    revision: 0,
    queue: Promise.resolve(),
    sequence: 0,
  };
}
realm[registryKey] ??= createRegistry();
const state = realm[registryKey];
const noHandler = "no handler attached; its owning component is not mounted";
const effectResult: DevActionFields = {
  fields: { handlerCount: { type: "integer" } },
};

function once(cleanup: () => void) {
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    cleanup();
  };
}

function assertDeclaration(spec: DevActionDeclaration, kind: Kind) {
  const errors = validateActionDeclaration(spec);
  if (kind === "effect" && spec?.route !== undefined)
    errors.push("route is only supported for dev actions");
  const timeout = spec?.execution?.timeoutMs;
  if (
    timeout !== undefined &&
    (!Number.isFinite(timeout) || timeout <= 0 || timeout > 2_147_483_647)
  ) {
    errors.push("execution.timeoutMs: expected a positive finite deadline");
  }
  if (errors.length)
    throw new Error(
      `Invalid dev ${kind} "${spec?.id ?? "?"}": ${errors.join("; ")}`,
    );
}

function define(spec: DevActionDeclaration, kind: Kind): Definition {
  assertDeclaration(spec, kind);
  if (state.entries.has(spec.id))
    throw new Error(`Dev action "${spec.id}" is already registered`);
  const id = spec.id;
  const entry = {
    kind,
    spec: kind === "effect" ? { ...spec, result: effectResult } : spec,
  };
  state.entries.set(id, entry);
  state.revision++;
  return {
    id,
    kind,
    dispose: once(() => {
      state.entries.delete(id);
      state.revision++;
    }),
  } as Definition;
}

/** Declare a development action. The newest attached handler runs on invocation. */
export function defineDevAction(
  declaration: DevActionDeclaration,
): DevActionDefinition {
  return define(declaration, "action") as DevActionDefinition;
}

/** Declare a broadcast effect. All attached handlers run in attachment order. */
export function defineDevEffect(
  declaration: DevEffectDeclaration,
): DevEffectDefinition {
  return define(declaration, "effect") as DevEffectDefinition;
}

function attach(
  definition: Definition | string,
  kind: Kind,
  run: DevActionRun,
  options?: DevActionHandlerOptions,
) {
  const id = typeof definition === "string" ? definition : definition.id;
  const declared = state.entries.get(id);
  if (
    (typeof definition !== "string" && definition.kind !== kind) ||
    (declared && declared.kind !== kind)
  ) {
    throw new Error(`"${id}" cannot accept a ${kind} handler`);
  }
  if (typeof run !== "function")
    throw new Error(`Invalid dev ${kind} handler for "${id}"`);
  const handler: Handler = { ...options, kind, run, active: new Set() };
  const handlers = state.handlers.get(id) ?? [];
  state.handlers.set(id, handlers);
  handlers.push(handler);
  return once(() => {
    handlers.splice(handlers.indexOf(handler), 1);
    if (!handlers.length) state.handlers.delete(id);
    for (const controller of handler.active) controller.abort("cancelled");
  });
}

/** Attach an action handler. Detaching it restores any previous handler. */
export function attachDevActionHandler(
  action: DevActionDefinition | string,
  run: DevActionRun,
  options?: DevActionHandlerOptions,
): () => void {
  return attach(action, "action", run, options);
}

/** Attach a handler to a broadcast effect and return its cleanup. */
export function attachDevEffectHandler(
  effect: DevEffectDefinition | string,
  run: DevActionRun,
  options?: DevActionHandlerOptions,
): () => void {
  return attach(effect, "effect", run, options);
}

/** Declare an action together with its handler. */
export function registerDevAction({
  run,
  ...spec
}: DevActionSpec): DevActionHandle {
  if (typeof run !== "function")
    throw new Error(`Invalid dev action handler for "${spec.id}"`);
  const definition = defineDevAction(spec);
  const detach = attachDevActionHandler(definition, run);
  return {
    dispose: once(() => {
      detach();
      definition.dispose();
    }),
  };
}

export function declarationKey(declaration: DevActionDeclaration) {
  return JSON.stringify(declaration, (_key, value: unknown) => {
    if (typeof value === "function") return "[function]";
    if (!value || typeof value !== "object" || Array.isArray(value))
      return value;
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort()
        .map((key) => [key, record[key]]),
    );
  });
}

export function retainAction(spec: DevActionDeclaration, key: string) {
  assertDeclaration(spec, "action");
  const existing = state.entries.get(spec.id);
  if (existing && !existing.owners) return () => {};
  const owner = { spec, key };
  const owners = existing?.owners ?? [];
  const retained = existing ?? { kind: "action" as const, spec, owners };
  if (owners.at(-1)?.key !== key) state.revision++;
  owners.push(owner);
  retained.spec = spec;
  state.entries.set(spec.id, retained);
  return once(() => {
    const previous = owners.at(-1);
    owners.splice(owners.indexOf(owner), 1);
    const next = owners.at(-1);
    if (!next) state.entries.delete(spec.id);
    else retained.spec = next.spec;
    if (next?.key !== previous?.key) state.revision++;
  });
}

/** Revision of the discoverable declaration contracts. */
export function devActionsRevision(): number {
  return state.revision;
}

/** Install a router navigator and return a cleanup that restores the prior one. */
export function setDevActionNavigator(
  navigator: DevActionNavigator | undefined,
): () => void {
  const registration = { value: navigator };
  state.navigators.push(registration);
  return once(() => {
    state.navigators.splice(state.navigators.indexOf(registration), 1);
  });
}

function attachedHandlers(entry: Entry) {
  return (state.handlers.get(entry.spec.id) ?? []).filter(
    (handler) => handler.kind === entry.kind,
  );
}

function availability(spec: DevActionDeclaration): {
  ready: boolean;
  reason?: string;
} {
  if (
    spec.availability?.platforms &&
    !spec.availability.platforms.includes(One.platform)
  ) {
    return { ready: false, reason: `not applicable on ${One.platform}` };
  }
  try {
    const ready = spec.availability?.ready;
    const verdict = typeof ready === "function" ? ready() : ready;
    return typeof verdict === "object" ? verdict : { ready: verdict !== false };
  } catch {
    return { ready: false, reason: "availability probe failed" };
  }
}

/** List declared actions and effects with their live availability. */
export function listDevActions(): DevActionInfo[] {
  return [...state.entries.values()].map((entry) => {
    const { spec, kind } = entry;
    const handlers = attachedHandlers(entry);
    const selected = kind === "effect" ? handlers : handlers.slice(-1);
    const scopes = new Set(
      selected.flatMap((handler) =>
        handler.readiness ? [handler.readiness] : [],
      ),
    );
    const { route } = spec;
    const live =
      kind === "action" && !handlers.length
        ? { ready: false, reason: noHandler }
        : availability(spec);
    return {
      id: spec.id,
      title: spec.title,
      group: spec.group?.trim(),
      description: spec.description,
      input: spec.input,
      result: spec.result,
      effects:
        route === undefined
          ? spec.effects
          : { ...spec.effects, navigation: true },
      availability: {
        ...live,
        ...(route === undefined
          ? {}
          : {
              route:
                typeof route === "string"
                  ? { url: route }
                  : { fromInput: true },
            }),
        platforms: spec.availability?.platforms,
        readyWhen: spec.availability?.readyWhen,
      },
      readiness: [...scopes].map((scope) => scope.snapshot()),
      execution: spec.execution,
    };
  });
}

type WorkResult = Pick<DevActionOutcome, "status" | "error" | "result">;
const fail = (
  code: string,
  message: string,
  failures?: DevActionFailure[],
): WorkResult => ({
  status: "failed",
  error: { code, message, ...(failures?.length ? { failures } : {}) },
});
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

async function resolveHandlers(
  entry: Entry,
  input: Record<string, unknown>,
  signal: AbortSignal,
  remainingMs: number,
  partialEffects: string[],
): Promise<Handler[]> {
  let handlers = attachedHandlers(entry);
  const { route } = entry.spec;
  if (entry.kind !== "action" || handlers.length || route === undefined)
    return handlers;
  const navigator = state.navigators.at(-1)?.value;
  if (!navigator) return handlers;
  const url = typeof route === "string" ? route : route(input);
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener("abort", abort, { once: true });
  const waitMs = Math.min(10_000, Math.max(1, Math.floor(remainingMs / 2)));
  const timeout = setTimeout(abort, waitMs);

  try {
    const outcome = await navigator.navigate(url, controller.signal);
    if (!outcome.ok)
      throw new DevNavigationError(outcome.code, outcome.message);
    partialEffects.push(`navigated to ${url}`);
    while (!controller.signal.aborted) {
      handlers = attachedHandlers(entry);
      if (handlers.length && availability(entry.spec).ready) return handlers;
      await sleep(25);
    }
    return [];
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
  }
}

/** Invoke a registered action or effect in the current app and return its outcome. */
export async function runDevAction(
  action: string | Definition,
  input?: Record<string, unknown>,
  options: DevActionInvocationOptions = {},
): Promise<DevActionOutcome> {
  const id = typeof action === "string" ? action : action.id;
  const requestId = `onyxia-${++state.sequence}`;
  const completed = (work: WorkResult): DevActionOutcome => ({
    ...work,
    requestId,
    completedAt: new Date().toISOString(),
  });

  if (
    options.registryRevision !== undefined &&
    options.registryRevision !== state.revision
  ) {
    return completed(
      fail("stale_identity", "The action registry has changed."),
    );
  }
  const registered = state.entries.get(id);
  if (
    !registered ||
    (typeof action !== "string" && action.kind !== registered.kind)
  ) {
    return completed(
      fail("invalid_selection", `No dev action or effect "${id}"`),
    );
  }
  const entry = registered;
  const { kind, spec } = entry;
  let validated: ReturnType<typeof validateActionInput>;
  try {
    validated = validateActionInput(spec.input, input);
  } catch (error) {
    return completed(fail("invalid_selection", errorMessage(error)));
  }
  if (!validated.ok)
    return completed(fail("invalid_selection", validated.errors.join("; ")));

  const args = validated.value;

  const duration = spec.execution?.timeoutMs ?? 30_000;
  const deadline = Date.now() + duration;
  const controller = new AbortController();
  const { signal } = controller;
  const callerSignal = spec.execution?.cancellable ? options.signal : undefined;
  const cancel = () => controller.abort("cancelled");
  const timeout = setTimeout(() => controller.abort("timeout"), duration);
  const handlers: DevActionHandlerOutcome[] = [];
  const readiness: unknown[] = [];
  const partialEffects: string[] = [];
  const failures: DevActionFailure[] = [];
  let current: DevActionHandlerOutcome | undefined;
  let finish!: (result: DevActionOutcome) => void;
  const outcome = new Promise<DevActionOutcome>((resolve) => {
    finish = resolve;
  });

  function complete(work: WorkResult) {
    clearTimeout(timeout);
    callerSignal?.removeEventListener("abort", cancel);
    signal.removeEventListener("abort", onAbort);
    finish({
      ...completed(work),
      ...(handlers.length
        ? { handlers: handlers.map((handler) => ({ ...handler })) }
        : {}),
      ...(partialEffects.length ? { partialEffects: [...partialEffects] } : {}),
      ...(readiness.length ? { readiness: [...readiness] } : {}),
    });
  }

  function onAbort() {
    if (current) current.status = "cancelled";
    complete(
      signal.reason === "timeout"
        ? fail("timeout", `Action "${id}" exceeded its deadline.`)
        : { status: "cancelled" },
    );
  }

  signal.addEventListener("abort", onAbort, { once: true });
  callerSignal?.addEventListener("abort", cancel, { once: true });
  if (callerSignal?.aborted) cancel();

  async function dispatch(): Promise<void> {
    if (signal.aborted) return;
    if (state.entries.get(id) !== entry) {
      complete(
        fail("unavailable", `Action "${id}" was disposed before dispatch.`),
      );
      return;
    }
    const active = new Set<Handler>();
    const context = {
      signal,
      requestId,
      reportPartialEffect: (effect: string) =>
        partialEffects.push(String(effect)),
    };

    try {
      const live = availability(spec);
      // A route-owned handler may report ready only after its screen mounts.
      const otherwiseRoutable =
        spec.route !== undefined && !attachedHandlers(entry).length;
      const targetsPlatform =
        spec.availability?.platforms?.includes(One.platform) ?? true;
      if (!targetsPlatform || (!live.ready && !otherwiseRoutable)) {
        complete(
          fail("unavailable", live.reason ?? "Action reported unavailable."),
        );
        return;
      }
      const attached = await resolveHandlers(
        { ...entry, spec },
        args,
        signal,
        deadline - Date.now(),
        partialEffects,
      );
      if (signal.aborted) return;
      if (state.entries.get(id) !== entry) {
        complete(
          fail(
            "unavailable",
            `Action "${id}" was disposed before its handler ran.`,
          ),
        );
        return;
      }
      if (kind === "action" && !attached.length) {
        complete(fail("unavailable", noHandler));
        return;
      }

      const cohort = kind === "effect" ? attached : attached.slice(-1);
      handlers.push(
        ...cohort.map((handler) => ({
          handler: attached.indexOf(handler),
          label: handler.label,
          status: "not-run" as const,
        })),
      );
      let result: unknown = { handlerCount: cohort.length };
      for (const [index, handler] of cohort.entries()) {
        if (signal.aborted) return;
        if (!attachedHandlers(entry).includes(handler)) {
          cancel();
          return;
        }
        current = handlers[index];
        active.add(handler);
        handler.active.add(controller);
        try {
          const value = await handler.run(args, context);
          if (signal.aborted) return;
          if (kind === "action") result = value;
          current.status = "succeeded";
        } catch (error) {
          if (signal.aborted) return;
          current.status = "failed";
          const { handler: position, label } = current;
          failures.push({
            handler: position,
            label,
            name: error instanceof Error ? error.name : "ThrownValue",
            message: errorMessage(error),
            ...(error instanceof Error && error.stack
              ? { stack: error.stack }
              : {}),
          });
          if (kind === "action") throw error;
        } finally {
          current = undefined;
        }
      }
      if (failures.length) {
        partialEffects.unshift(
          `${cohort.length - failures.length} of ${cohort.length} handlers completed`,
        );
        complete(
          fail(
            "execution_failure",
            `${failures.length} of ${cohort.length} handlers failed`,
            failures,
          ),
        );
        return;
      }

      const scopes = new Set(
        cohort.flatMap((handler) =>
          handler.readiness ? [handler.readiness] : [],
        ),
      );
      if (scopes.size) {
        try {
          readiness.push(
            ...(await Promise.all(
              [...scopes].map((scope) =>
                scope.wait({
                  signal,
                  timeoutMs: Math.min(
                    10_000,
                    Math.max(1, Math.floor((deadline - Date.now()) / 2)),
                  ),
                  includeBackground: true,
                }),
              ),
            )),
          );
        } catch (error) {
          if (signal.aborted) return;
          readiness.push(...[...scopes].map((scope) => scope.snapshot()));
          partialEffects.push(
            "handlers completed; registered work did not settle",
          );
          complete(fail("readiness_failed", errorMessage(error)));
          return;
        }
      }
      if (signal.aborted) return;
      const output = validateActionOutput(spec.result, result);
      if (output.ok) {
        complete({ status: "succeeded", result: output.value });
      } else {
        if (!partialEffects.length)
          partialEffects.push(
            "action ran to completion; its result was rejected",
          );
        complete(fail("execution_failure", output.errors.join("; ")));
      }
    } catch (error) {
      if (!signal.aborted) {
        const code =
          error instanceof DevNavigationError
            ? error.code
            : "execution_failure";
        complete(fail(code, errorMessage(error), failures));
      }
    } finally {
      for (const handler of active) handler.active.delete(controller);
    }
  }

  if (spec.execution?.concurrency === "overlap") void dispatch();
  else state.queue = state.queue.then(dispatch);
  return outcome;
}
