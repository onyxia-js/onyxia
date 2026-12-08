import { proxy, type Proxy as MutableProxy } from "./state.js";

/** Registry of Valtio proxies retained by stable string identity. */
export type PinnedProxyRegistry<T extends object> = {
  /** Remove the proxy for an ID and report whether it existed. */
  delete(id: string): boolean;
  /** Reuse the proxy for an ID or initialize it on first access. */
  get(id: string, create: () => T): MutableProxy<T>;
  /** Remove proxies for IDs outside the supplied set. */
  retain(ids: Iterable<string>): void;
};

export function createPinnedProxyRegistry<
  T extends object,
>(): PinnedProxyRegistry<T> {
  const entries = new Map<string, MutableProxy<T>>();

  return {
    delete(id) {
      return entries.delete(id);
    },
    get(id, create) {
      const existing = entries.get(id);

      if (existing) {
        return existing;
      }

      const pinnedProxy = proxy(create());

      entries.set(id, pinnedProxy);
      return pinnedProxy;
    },
    retain(ids) {
      const retainedIds = new Set(ids);

      for (const id of entries.keys()) {
        if (!retainedIds.has(id)) {
          entries.delete(id);
        }
      }
    },
  };
}
