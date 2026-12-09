import { use, useSyncExternalStore } from 'react'

type AssetLoad = {
  promise: Promise<void>
  expiry?: ReturnType<typeof setTimeout>
}

type Settlement = 'fulfilled' | 'rejected'

const cacheLifetime = 5 * 60 * 1000
const settledLoads = new WeakMap<Promise<void>, Settlement>()

export function createAssetCache<Args extends unknown[]>(
  load: (...args: Args) => Promise<void>,
) {
  const entries = new Map<string, AssetLoad>()

  return {
    load(key: string, ...args: Args) {
      const existing = entries.get(key)

      if (existing) {
        return existing.promise
      }

      const entry: AssetLoad = {
        promise: Promise.resolve().then(() => load(...args)),
      }

      entries.set(key, entry)

      // Let pending requests stay shared until they settle.
      function settle(status: Settlement) {
        settledLoads.set(entry.promise, status)
        entry.expiry = setTimeout(() => entries.delete(key), cacheLifetime)
      }

      void entry.promise.then(
        () => settle('fulfilled'),
        () => settle('rejected'),
      )

      return entry.promise
    },

    resetError(key: string) {
      const entry = entries.get(key)

      if (entry && settledLoads.get(entry.promise) === 'rejected') {
        clearTimeout(entry.expiry)
        entries.delete(key)
      }
    },
  }
}

type AssetGroup = {
  children: WeakMap<Promise<void>, AssetGroup>
  promise?: Promise<void>
}

const groups: AssetGroup = { children: new WeakMap() }

export function waitForAssets(loads: readonly Promise<void>[]): Promise<void> {
  if (loads.length === 0) {
    return Promise.resolve()
  }

  if (loads.length === 1) {
    return loads[0]
  }

  // React needs the same aggregate promise across retries. Weak keys let a
  // group disappear when any of its resource promises leaves the cache.
  let group = groups

  for (const load of loads) {
    let next = group.children.get(load)

    if (!next) {
      next = { children: new WeakMap() }
      group.children.set(load, next)
    }

    group = next
  }

  if (!group.promise) {
    group.promise = Promise.all(loads).then(() => {})
    // Callers may preload without awaiting a result.
    void group.promise.catch(() => {})
  }

  return group.promise
}

const subscribe = () => () => {}
const serverSnapshot = () => false

export function useAssetLoads(
  canLoad: () => boolean,
  getLoads: () => Promise<void>[],
) {
  const client = useSyncExternalStore(subscribe, canLoad, serverSnapshot)

  if (client) {
    const loads = getLoads()

    if (loads.some((load) => settledLoads.get(load) !== 'fulfilled')) {
      use(waitForAssets(loads))
    }
  }
}
