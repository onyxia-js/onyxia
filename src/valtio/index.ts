export {
  /** Context handle for a pinned proxy scope. */
  type PinnedProxyContext,
  /** Provide stable proxies keyed by retained string IDs. */
  PinnedProxyScope,
  /** Create a context handle for a pinned proxy scope. */
  createPinnedProxyStore,
  /** Get a stable proxy for an ID in a pinned proxy scope. */
  usePinnedProxy,
} from "./pinned-proxy.js";
export type {
  /** Storage for proxies keyed by stable string IDs. */
  PinnedProxyRegistry,
} from "./pinned-proxy-registry.js";
export {
  /** Recursively read-only view of a value. */
  type DeepReadonly,
  /** Setup callback for a mounted proxy. */
  type MountCallback,
  /** Cleanup value returned by a mount callback. */
  type MountDisposable,
  /** Result accepted from a mount callback. */
  type MountResult,
  /** Mutable identity of an explicit proxy. */
  type Proxy,
  /** Read-only view of a live proxy. */
  type ReadonlyProxy,
  /** Branded point-in-time proxy state. */
  type Snapshot,
  /** Register setup and cleanup work for a proxy. */
  onMount,
  /** Create an explicitly composable Valtio proxy. */
  proxy,
  /** Expose a live proxy as read-only in TypeScript. */
  readonly,
  /** Mark an object as an opaque Valtio reference. */
  ref,
  /** Read a point-in-time snapshot of a live proxy. */
  snapshot,
  /** Subscribe to changes in a live proxy. */
  subscribe,
} from "./state.js";
export {
  /** Read tracked state and activate the lifecycle of reachable proxies. */
  useSnapshot,
} from "./state-react.js";
