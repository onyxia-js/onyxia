# Valtio

Install Valtio in the app that imports `onyxia/valtio`. Onyxia declares Valtio as an optional peer, so apps that use other Onyxia modules can omit it.

```sh
bun add valtio@^2.3.2
```

## Create a container

Create a proxy inside a factory and expose the same live proxy with `readonly()`, which restricts writes in TypeScript. Keep the mutable binding private so actions like `counter$.increment()` update it through their closure. The standard naming practice for Onyxia's Valtio containers is to use a `$` suffix for live containers (`counter$`) and the plain name for snapshots (`counter`). This makes the difference visible at each use.

```ts
import { proxy, readonly, snapshot } from "onyxia/valtio";

function createCounter() {
  const state$ = proxy({ count: 0, increment });

  function increment() {
    state$.count += 1;
  }

  return readonly(state$);
}

const counter$ = createCounter();
const counter = snapshot(counter$);

counter.increment();
console.log(counter.count, snapshot(counter$).count); // 0, 1
```

## Read and subscribe

`snapshot(counter$)` captures a point-in-time value. In React, `useSnapshot(counter$)` subscribes to the fields the component reads. This button reads `counter.count` and calls the action from the snapshot.

```tsx
import { useSnapshot } from "onyxia/valtio";

function Counter() {
  const counter = useSnapshot(counter$);
  return <button onClick={counter.increment}>{counter.count}</button>;
}
```

Outside React, use `subscribe(counter$, listener)` to observe changes and call the returned function when the listener is no longer needed. This example passes `true` to deliver the notification synchronously.

```ts
import { subscribe } from "onyxia/valtio";

const unsubscribe = subscribe(
  counter$,
  () => {
    const counter = snapshot(counter$);
    console.log(counter.count);
  },
  true,
);
counter$.increment(); // Logs the new count.
unsubscribe();
```

## Compose containers

Store live child proxies directly in a parent proxy so the parent sees changes to the same children. Wrap a collection in an explicit proxy when it holds child containers, as in `counters$` below.

```ts
const counters$ = readonly(proxy([counter$]));
const dashboard$ = readonly(proxy({ counters: counters$ }));

counter$.increment();
const dashboard = snapshot(dashboard$);
console.log(dashboard.counters[0].count);
```

Use `ref(value)` for an opaque reference. For example, `ref(counter$)` leaves that counter available as a live value while excluding it from the parent's reactive and lifecycle traversal.

```ts
import { ref } from "onyxia/valtio";

const externalCounter$ = createCounter();
const references$ = readonly(proxy({ counter: ref(externalCounter$) }));
const references = snapshot(references$);

console.log(references.counter === externalCounter$); // true
```

## Manage setup and cleanup

Register `onMount(state$, setup)` inside the factory. When either of the two components below mounts, its `useSnapshot()` call starts the shared clock. Both can read the same clock while a single interval runs. The interval stops once both components unmount.

```tsx
import { onMount, proxy, readonly, useSnapshot } from "onyxia/valtio";

function createClock() {
  const state$ = proxy({ seconds: 0 });

  onMount(state$, () => {
    const timer = setInterval(() => {
      state$.seconds += 1;
    }, 1000);
    return () => clearInterval(timer);
  });

  return readonly(state$);
}

const clock$ = createClock();
const panel$ = readonly(proxy({ clock: clock$ }));

function ClockPanel() {
  const panel = useSnapshot(panel$);
  return <p>{panel.clock.seconds}</p>;
}

function ClockBadge() {
  const clock = useSnapshot(clock$);
  return <span>{clock.seconds}</span>;
}
```

Setup can also return a disposable object or an array of cleanup functions and disposable objects. In this callback, cleanup stops the timer before unsubscribing because entries are disposed in reverse order.

```ts
function createTickingCounter() {
  const state$ = proxy({ count: 0 });

  onMount(state$, () => {
    const unsubscribe = subscribe(state$, () => console.log(state$.count));
    const timer = setInterval(() => {
      state$.count += 1;
    }, 1000);
    return [unsubscribe, { dispose: () => clearInterval(timer) }];
  });

  return readonly(state$);
}
```

## Retain proxies by ID

Create a context with `createPinnedProxyStore<State>()` and give it to both `PinnedProxyScope` and `usePinnedProxy()`. The hook calls the plain-object initializer when it creates a proxy. In this example, row `b` keeps its count when it goes offscreen because it remains in `retainIds`. Removing `b` from `retainIds` prunes its proxy after commit.

```tsx
import {
  createPinnedProxyStore,
  PinnedProxyScope,
  usePinnedProxy,
  useSnapshot,
} from "onyxia/valtio";

const rowStore = createPinnedProxyStore<{ count: number }>();

function CounterRow({ id }: { id: string }) {
  const counter$ = usePinnedProxy(rowStore, id, () => ({ count: 0 }));
  const counter = useSnapshot(counter$);

  return (
    <button onClick={() => counter$.count++}>
      {id} ({counter.count})
    </button>
  );
}

function CounterList({ showB }: { showB: boolean }) {
  return (
    <PinnedProxyScope context={rowStore} retainIds={["a", "b"]}>
      <CounterRow id="a" />
      {showB && <CounterRow id="b" />}
    </PinnedProxyScope>
  );
}
```

Without the scope, the hook keeps a proxy local to the mounted component. Each row below has its own count even though both use the same ID.

```tsx
function StandaloneCounters() {
  return (
    <>
      <CounterRow id="a" />
      <CounterRow id="a" />
    </>
  );
}
```

<!-- API reference generated by bun run docs. Edit the module TSDoc. -->

## API reference

```ts
import { type Context, type ReactNode } from "react";
```

### Functions

#### `createPinnedProxyStore`

Create a typed context handle for a {@link PinnedProxyScope}.

```ts
export function createPinnedProxyStore<
  T extends object,
>(): PinnedProxyContext<T>;
```

#### `onMount`

Register setup and cleanup work for a proxy.

Register callbacks during proxy initialization, before exposing the proxy with {@link readonly}.
Multiple callbacks run in registration order and clean up in reverse order.

```ts
export function onMount<T extends object>(
  proxyObject: Proxy<T>,
  callback: MountCallback,
): void;
```

#### `proxy`

Create an explicitly composable Valtio proxy.

```ts
export function proxy<T extends object>(baseObject?: T): Proxy<T>;
```

#### `readonly`

Return the same live proxy with recursive read-only authority at the type level.

```ts
export function readonly<T extends object>(
  proxyObject: Proxy<T>,
): ReadonlyProxy<T>;
```

#### `ref`

Mark an object as an opaque Valtio reference and a proxy-composition boundary.

```ts
export function ref<T extends object>(
  value: T,
): T & {
  $$valtioSnapshot: T;
};
```

#### `snapshot`

Create an immutable, branded point-in-time snapshot of a live proxy.

```ts
export function snapshot<T extends object>(
  proxyObject: Proxy<T> | ReadonlyProxy<T>,
): Snapshot<T>;
```

#### `usePinnedProxy`

Return the stable Valtio proxy for an ID in the nearest scope.

The initializer returns a plain object and is only called when a proxy must be created. Without a
scope, the hook keeps one component-local proxy so the same hook remains useful standalone.

```ts
export function usePinnedProxy<T extends object>(
  context: PinnedProxyContext<T>,
  id: string,
  createInitialState: () => T,
): MutableProxy<T>;
```

#### `useSnapshot`

Subscribe to a live proxy and activate its reachable lifecycle graph for this consumer.

```ts
export function useSnapshot<T extends object>(
  proxyObject: MutableProxy<T> | ReadonlyProxy<T>,
  options?: {
    sync?: boolean;
  },
): Snapshot<T>;
```

#### `PinnedProxyScope`

Provide stable Valtio proxies for IDs in the retained identity set.

`retainIds` is the complete set of identities that should remain available, not just the
currently visible virtualization window. Entries outside the set are pruned after commit.

```ts
export function PinnedProxyScope<T extends object>({
  children,
  context,
  retainIds,
}: {
  children: ReactNode;
  context: PinnedProxyContext<T>;
  retainIds: readonly string[];
}): import("react").FunctionComponentElement<
  import("react").ProviderProps<PinnedProxyRegistry<T> | null>
>;
```

**Properties**

- `children`
  Descendants that can look up retained proxies.

- `context`
  Context handle created by {@link createPinnedProxyStore}.

- `retainIds`
  Complete set of IDs to keep across commits.

### Types

#### `AnyFunction`

```ts
type AnyFunction = (...args: never[]) => unknown;
```

#### `DeepReadonly`

Recursively read-only view of a value.

Functions and platform value objects retain their runtime shape. Collections expose their
read-only interfaces, promises preserve their asynchronous shape, and Valtio snapshot overrides
such as `ref()` and state primitives can provide an explicit snapshot type. Required upstream
overrides take precedence; optional overrides are honored only when explicitly declared rather
than inherited from a string index signature.

```ts
export type DeepReadonly<T> = T extends {
  readonly [readonlyProxyBrand]: infer V;
}
  ? DeepReadonly<V>
  : T extends {
        readonly [mutableProxyBrand]: infer V;
      }
    ? DeepReadonly<V>
    : T extends {
          $$valtioSnapshot: infer S;
        }
      ? S
      : "$$valtioSnapshot" extends keyof T
        ? string extends keyof T
          ? DeepReadonlyValue<T>
          : T extends {
                $$valtioSnapshot?: infer S;
              }
            ? Exclude<S, undefined>
            : DeepReadonlyValue<T>
        : DeepReadonlyValue<T>;
```

#### `DeepReadonlyValue`

```ts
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
          ? {
              readonly [K in keyof T]: DeepReadonly<T[K]>;
            }
          : T;
```

#### `MountCallback`

Setup callback activated while its proxy is reachable from a mounted proxy root.

```ts
export type MountCallback = () => MountResult;
```

#### `MountDisposable`

Cleanup value returned by an {@link onMount} callback.

```ts
export type MountDisposable =
  | (() => void)
  | {
      dispose(): void;
    }
  | Disposable;
```

**Properties**

- `dispose`
  Release the resources acquired by setup.

#### `MountResult`

Result accepted from an {@link onMount} callback.

```ts
export type MountResult = void | MountDisposable | readonly MountDisposable[];
```

#### `PinnedProxyContext`

Context handle created by {@link createPinnedProxyStore}.

```ts
export type PinnedProxyContext<T extends object> =
  Context<PinnedProxyRegistry<T> | null>;
```

#### `PinnedProxyRegistry`

Registry of Valtio proxies retained by stable string identity.

```ts
export type PinnedProxyRegistry<T extends object> = {
  delete(id: string): boolean;
  get(id: string, create: () => T): MutableProxy<T>;
  retain(ids: Iterable<string>): void;
};
```

**Properties**

- `delete`
  Remove the proxy for an ID and report whether it existed.

- `get`
  Reuse the proxy for an ID or initialize it on first access.

- `retain`
  Remove proxies for IDs outside the supplied set.

#### `Primitive`

```ts
type Primitive = bigint | boolean | null | number | string | symbol | undefined;
```

#### `Proxy`

Mutable proxy identity returned by {@link proxy}.

```ts
export type Proxy<T extends object> = ProxyValue<T> & {
  readonly [mutableProxyBrand]: T;
};
```

#### `ProxyValue`

```ts
type ProxyValue<T extends object> = {
  [K in keyof T as K extends "$$valtioSnapshot" ? never : K]: T[K];
};
```

#### `ReadonlyProxy`

Public read-only view of a live proxy returned by {@link readonly}.

```ts
export type ReadonlyProxy<T extends object> = ReadonlyProxyValue<T> & {
  readonly [readonlyProxyBrand]: T;
};
```

#### `ReadonlyProxyValue`

```ts
type ReadonlyProxyValue<T extends object> = {
  readonly [K in keyof T as K extends "$$valtioSnapshot"
    ? never
    : K]: DeepReadonly<T[K]>;
};
```

#### `Snapshot`

Immutable point-in-time state returned by {@link snapshot} and {@link useSnapshot}.

The type-only brand prevents snapshots from being passed back to proxy read APIs.

```ts
export type Snapshot<T> = DeepReadonly<T> & {
  readonly [snapshotBrand]: true;
};
```

### Constants

#### `mutableProxyBrand`

```ts
const mutableProxyBrand: unique symbol;
```

#### `readonlyProxyBrand`

```ts
const readonlyProxyBrand: unique symbol;
```

#### `snapshotBrand`

```ts
const snapshotBrand: unique symbol;
```

#### `subscribe`

Subscribe to changes in a live Valtio proxy.

```ts
export const subscribe: typeof valtio.subscribe;
```
