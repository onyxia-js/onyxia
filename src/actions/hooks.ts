import { useEffect, useLayoutEffect, useRef } from "react";
import {
  attachDevActionHandler,
  attachDevEffectHandler,
  declarationKey,
  retainAction,
} from "./registry.js";
import type {
  DevActionDefinition,
  DevActionHandlerOptions,
  DevActionRun,
  DevActionSpec,
  DevEffectDefinition,
} from "./types.js";

/** Options for a mounted development action or effect. */
export interface DevActionHookOptions {
  /** Set false to detach the handler while keeping its component mounted. */
  enabled?: boolean;
  /** Static component label for handler diagnostics. */
  label?: string;
}

/** Declare and handle a development action for the lifetime of a component. */
export function useDevAction(
  spec: DevActionSpec,
  options?: DevActionHookOptions,
): void {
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
        { label },
      );
    } catch (error) {
      release();
      throw error;
    }

    return () => {
      detach();
      release();
    };
  }, [key, enabled, label]);
}

function useHandler<T extends DevActionDefinition | DevEffectDefinition>(
  attach: (
    definition: T,
    run: DevActionRun,
    options: DevActionHandlerOptions,
  ) => () => void,
  definition: T,
  run: DevActionRun,
  options?: DevActionHookOptions,
) {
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
      { label },
    );
  }, [attach, definition, enabled, label]);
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
