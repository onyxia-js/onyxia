/// <reference lib="esnext.disposable" preserve="true" />

import * as valtio from "valtio/vanilla";

declare const mutableProxyBrand: unique symbol;
declare const readonlyProxyBrand: unique symbol;
declare const snapshotBrand: unique symbol;

type Primitive = bigint | boolean | null | number | string | symbol | undefined;
type AnyFunction = (...args: never[]) => unknown;

/**
 * Recursively read-only view of a value.
 *
 * Functions and platform value objects retain their runtime shape. Collections expose their
 * read-only interfaces, promises preserve their asynchronous shape, and Valtio snapshot overrides
 * such as `ref()` and state primitives can provide an explicit snapshot type. Required upstream
 * overrides take precedence; optional overrides are honored only when explicitly declared rather
 * than inherited from a string index signature.
 */
export type DeepReadonly<T> = T extends {
  readonly [readonlyProxyBrand]: infer V;
}
  ? DeepReadonly<V>
  : T extends { readonly [mutableProxyBrand]: infer V }
    ? DeepReadonly<V>
    : T extends { $$valtioSnapshot: infer S }
      ? S
      : "$$valtioSnapshot" extends keyof T
        ? string extends keyof T
          ? DeepReadonlyValue<T>
          : T extends { $$valtioSnapshot?: infer S }
            ? Exclude<S, undefined>
            : DeepReadonlyValue<T>
        : DeepReadonlyValue<T>;

type DeepReadonlyValue<T> = T extends
  | Primitive
  | AnyFunction
  | Date
  | Error
  | RegExp
  ? T
  : T extends Promise<infer V>
    ? Promise<DeepReadonly<V>>
    : T extends ReadonlyMap<infer K, infer V>
      ? ReadonlyMap<DeepReadonly<K>, DeepReadonly<V>>
      : T extends ReadonlySet<infer V>
        ? ReadonlySet<DeepReadonly<V>>
        : T extends object
          ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
          : T;

type ProxyValue<T extends object> = {
  [K in keyof T as K extends "$$valtioSnapshot" ? never : K]: T[K];
};

type ReadonlyProxyValue<T extends object> = {
  readonly [K in keyof T as K extends "$$valtioSnapshot"
    ? never
    : K]: DeepReadonly<T[K]>;
};

/** Mutable proxy identity returned by {@link proxy}. */
export type Proxy<T extends object> = ProxyValue<T> & {
  readonly [mutableProxyBrand]: T;
};

/** Public read-only view of a live proxy returned by {@link readonly}. */
export type ReadonlyProxy<T extends object> = ReadonlyProxyValue<T> & {
  readonly [readonlyProxyBrand]: T;
};

/**
 * Immutable point-in-time state returned by {@link snapshot} and {@link useSnapshot}.
 *
 * The type-only brand prevents snapshots from being passed back to proxy read APIs.
 */
export type Snapshot<T> = DeepReadonly<T> & {
  readonly [snapshotBrand]: true;
};

/** Cleanup value returned by an {@link onMount} callback. */
export type MountDisposable =
  | (() => void)
  | {
      /** Release the resources acquired by setup. */
      dispose(): void;
    }
  | Disposable;

/** Result accepted from an {@link onMount} callback. */
// biome-ignore lint/suspicious/noConfusingVoidType: Setup callbacks can return nothing and infer void.
export type MountResult = void | MountDisposable | readonly MountDisposable[];

/** Setup callback activated while its proxy is reachable from a mounted proxy root. */
export type MountCallback = () => MountResult;

type ProxyMetadata = {
  mounts: MountCallback[];
  sealed: boolean;
};

type ActiveRoot = {
  refs: number;
  unsubscribe: () => void;
};

const proxyMetadata = new WeakMap<object, ProxyMetadata>();
const referenceObjects = new WeakSet<object>();
const activeRoots = new Map<object, ActiveRoot>();
const activeMounts = new Map<object, readonly MountDisposable[]>();
let reachableProxies = new Set<object>();
let reconcileScheduled = false;

/** Create an explicitly composable Valtio proxy. */
export function proxy<T extends object>(baseObject: T = {} as T): Proxy<T> {
  const proxyObject = valtio.proxy(baseObject) as Proxy<T>;

  proxyMetadata.set(proxyObject, {
    mounts: [],
    sealed: false,
  });

  return proxyObject;
}

/**
 * Register setup and cleanup work for a proxy.
 *
 * Register callbacks during proxy initialization, before exposing the proxy with {@link readonly}.
 * Multiple callbacks run in registration order and clean up in reverse order.
 */
export function onMount<T extends object>(
  proxyObject: Proxy<T>,
  callback: MountCallback,
): void {
  const metadata = proxyMetadata.get(proxyObject);

  if (!metadata) {
    throw new Error("onMount() requires a proxy created by onyxia/valtio.");
  }

  if (metadata.sealed) {
    throw new Error("onMount() must be called before the proxy is mounted.");
  }

  metadata.mounts.push(callback);
}

/** Return the same live proxy with recursive read-only authority at the type level. */
export function readonly<T extends object>(
  proxyObject: Proxy<T>,
): ReadonlyProxy<T> {
  const production =
    (import.meta.env as { readonly PROD?: boolean } | undefined)?.PROD === true;

  if (!production && !proxyMetadata.has(proxyObject)) {
    throw new Error("readonly() requires a proxy created by onyxia/valtio.");
  }

  return proxyObject as unknown as ReadonlyProxy<T>;
}

/** Create an immutable, branded point-in-time snapshot of a live proxy. */
export function snapshot<T extends object>(
  proxyObject: Proxy<T> | ReadonlyProxy<T>,
): Snapshot<T> {
  return valtio.snapshot(proxyObject) as Snapshot<T>;
}

/** Mark an object as an opaque Valtio reference and a proxy-composition boundary. */
export function ref<T extends object>(value: T) {
  referenceObjects.add(value);
  return valtio.ref(value);
}

/** Subscribe to changes in a live Valtio proxy. */
export const subscribe: typeof valtio.subscribe = valtio.subscribe;

export function acquireProxyRoot(proxyObject: object) {
  const existing = activeRoots.get(proxyObject);

  if (existing) {
    existing.refs += 1;
  } else {
    activeRoots.set(proxyObject, {
      refs: 1,
      unsubscribe: valtio.subscribe(proxyObject, scheduleReconcile),
    });

    try {
      reconcile();
    } catch (error) {
      // A failed effect setup registers no React cleanup.
      try {
        release();
      } catch (cleanupError) {
        throwCollectedErrors([error, cleanupError]);
      }
      throw error;
    }
  }

  return release;

  function release() {
    const activeRoot = activeRoots.get(proxyObject);

    if (!activeRoot) {
      return;
    }

    activeRoot.refs -= 1;

    if (activeRoot.refs > 0) {
      return;
    }

    activeRoot.unsubscribe();
    activeRoots.delete(proxyObject);
    reconcile();
  }
}

function scheduleReconcile() {
  if (reconcileScheduled) {
    return;
  }

  reconcileScheduled = true;
  queueMicrotask(() => {
    reconcileScheduled = false;
    reconcile();
  });
}

function reconcile() {
  const nextReachable = collectReachableProxies();
  const settledReachable = new Set<object>();
  const errors: unknown[] = [];

  try {
    for (const proxyObject of reachableProxies) {
      if (!nextReachable.has(proxyObject)) {
        try {
          deactivate(proxyObject);
        } catch (error) {
          errors.push(error);
        }
      } else {
        settledReachable.add(proxyObject);
      }
    }

    for (const proxyObject of nextReachable) {
      if (reachableProxies.has(proxyObject)) {
        continue;
      }

      try {
        activate(proxyObject);
        settledReachable.add(proxyObject);
      } catch (error) {
        errors.push(error);
      }
    }
  } finally {
    reachableProxies = settledReachable;
  }

  throwCollectedErrors(errors);
}

function collectReachableProxies() {
  const reachable = new Set<object>();
  const pending = [...activeRoots.keys()];

  for (let index = 0; index < pending.length; index += 1) {
    const proxyObject = pending[index];

    if (reachable.has(proxyObject)) {
      continue;
    }

    const metadata = proxyMetadata.get(proxyObject);

    if (!metadata) {
      continue;
    }

    reachable.add(proxyObject);

    for (const key of Reflect.ownKeys(proxyObject)) {
      const descriptor = Reflect.getOwnPropertyDescriptor(proxyObject, key);

      if (!descriptor || !("value" in descriptor)) {
        continue;
      }

      const value = descriptor.value;

      if (
        typeof value === "object" &&
        value !== null &&
        !referenceObjects.has(value) &&
        proxyMetadata.has(value)
      ) {
        pending.push(value);
      }
    }
  }

  return reachable;
}

function activate(proxyObject: object) {
  const metadata = proxyMetadata.get(proxyObject);

  if (!metadata) {
    return;
  }

  metadata.sealed = true;

  if (metadata.mounts.length === 0) {
    return;
  }

  const disposables: MountDisposable[] = [];

  try {
    for (const mount of metadata.mounts) {
      const result = mount();

      if (Array.isArray(result)) {
        disposables.push(...result);
      } else if (result) {
        disposables.push(result as MountDisposable);
      }
    }
  } catch (error) {
    const errors = [error];

    try {
      disposeAll(disposables);
    } catch (cleanupError) {
      errors.push(cleanupError);
    }

    throwCollectedErrors(errors);
  }

  activeMounts.set(proxyObject, disposables);
}

function deactivate(proxyObject: object) {
  const disposables = activeMounts.get(proxyObject);

  if (!disposables) {
    return;
  }

  activeMounts.delete(proxyObject);
  disposeAll(disposables);
}

function disposeAll(disposables: readonly MountDisposable[]) {
  const errors: unknown[] = [];

  for (let index = disposables.length - 1; index >= 0; index -= 1) {
    const disposable = disposables[index];

    try {
      if (typeof disposable === "function") {
        disposable();
      } else if (Symbol.dispose in disposable) {
        disposable[Symbol.dispose]();
      } else {
        disposable.dispose();
      }
    } catch (error) {
      errors.push(error);
    }
  }

  throwCollectedErrors(errors);
}

function throwCollectedErrors(errors: readonly unknown[]) {
  if (errors.length === 0) {
    return;
  }

  if (errors.length === 1) {
    throw errors[0];
  }

  throw new AggregateError(
    errors,
    "Multiple state lifecycle operations failed.",
  );
}
