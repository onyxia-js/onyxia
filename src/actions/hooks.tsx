import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import {
  attachDevActionHandler,
  attachDevEffectHandler,
  declarationKey,
  retainAction,
} from "./registry.js";
import type {
  DevActionDefinition,
  DevActionReadiness,
  DevActionRun,
  DevActionSpec,
  DevEffectDefinition,
} from "./types.js";

const ReadinessContext = createContext<DevActionReadiness | undefined>(
  undefined,
);

/** Props for scoping action handlers to an app's readiness owner. */
export interface DevActionReadinessProviderProps {
  /** Owner to wait on after a handler runs. */
  readiness: DevActionReadiness;
  /** Descendants whose handlers are scoped to this owner. */
  children?: ReactNode;
}

/** Associate development action and effect hooks with registered app work. */
export function DevActionReadinessProvider({
  readiness,
  children,
}: DevActionReadinessProviderProps) {
  return (
    <ReadinessContext.Provider value={readiness}>
      {children}
    </ReadinessContext.Provider>
  );
}

/** Options for a mounted development action or effect. */
export interface DevActionHookOptions {
  /** Set false to detach the handler while keeping its component mounted. */
  enabled?: boolean;
  /** Set false for diagnostics that should return before registered work settles. */
  waitForReadiness?: boolean;
  /** Static component label for handler diagnostics. */
  label?: string;
}

/** Declare and handle a development action for the lifetime of a component. */
export function useDevAction(
  spec: DevActionSpec,
  options?: DevActionHookOptions,
): void {
  const owner = useContext(ReadinessContext);
  const readiness = options?.waitForReadiness === false ? undefined : owner;
  const enabled = options?.enabled !== false;
  const label = options?.label;
  const latest = useRef(spec);
  useLayoutEffect(() => {
    latest.current = spec;
  }, [spec]);
  const { run: _run, ...declaration } = spec;
  const key = declarationKey(declaration);

  useEffect(() => {
    if (!enabled) return;
    const { run: _run, availability, route, ...current } = latest.current;
    const release = retainAction(
      {
        ...current,
        availability:
          typeof availability?.ready === "function"
            ? {
                ...availability,
                ready: () => {
                  const probe = latest.current.availability?.ready;
                  return typeof probe === "function"
                    ? probe()
                    : (probe ?? true);
                },
              }
            : availability,
        route:
          typeof route === "function"
            ? (input) => {
                const currentRoute = latest.current.route;
                return typeof currentRoute === "function"
                  ? currentRoute(input)
                  : (currentRoute ?? route(input));
              }
            : route,
      },
      key,
    );

    let detach: () => void;
    try {
      detach = attachDevActionHandler(
        current.id,
        (input, context) => latest.current.run(input, context),
        { label, readiness },
      );
    } catch (error) {
      release();
      throw error;
    }

    return () => {
      detach();
      release();
    };
  }, [key, enabled, label, readiness]);
}

function useHandler<T extends DevActionDefinition | DevEffectDefinition>(
  attach: (
    definition: T,
    run: DevActionRun,
    options: { label?: string; readiness?: DevActionReadiness },
  ) => () => void,
  definition: T,
  run: DevActionRun,
  options?: DevActionHookOptions,
) {
  const owner = useContext(ReadinessContext);
  const readiness = options?.waitForReadiness === false ? undefined : owner;
  const enabled = options?.enabled !== false;
  const label = options?.label;
  const latest = useRef(run);
  useLayoutEffect(() => {
    latest.current = run;
  }, [run]);

  useEffect(() => {
    if (!enabled) return;
    return attach(
      definition,
      (input, context) => latest.current(input, context),
      { label, readiness },
    );
  }, [attach, definition, enabled, label, readiness]);
}

/** Attach an action handler that reads the latest render's state. */
export function useDevActionHandler(
  action: DevActionDefinition,
  run: DevActionRun,
  options?: DevActionHookOptions,
): void {
  useHandler(attachDevActionHandler, action, run, options);
}

/** Attach a broadcast effect handler that reads the latest render's state. */
export function useDevEffect(
  effect: DevEffectDefinition,
  run: DevActionRun,
  options?: DevActionHookOptions,
): void {
  useHandler(attachDevEffectHandler, effect, run, options);
}
