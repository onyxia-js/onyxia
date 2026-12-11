import {
  createContext,
  createElement,
  useContext,
  useLayoutEffect,
  useState,
  type Context,
  type ReactNode,
} from 'react'

import {
  createPinnedProxyRegistry,
  type PinnedProxyRegistry,
} from 'onyxia/valtio/pinned-proxy-registry.js'

import { proxy, type Proxy as MutableProxy } from 'onyxia/valtio/state.js'

/** Context handle created by {@link createPinnedProxyStore}. */
export type PinnedProxyContext<T extends object> =
  Context<PinnedProxyRegistry<T> | null>

/** Create a typed context handle for a {@link PinnedProxyScope}. */
export function createPinnedProxyStore<
  T extends object,
>(): PinnedProxyContext<T> {
  return createContext<PinnedProxyRegistry<T> | null>(null)
}

/**
 * Provide stable Valtio proxies for IDs in the retained identity set.
 *
 * `retainIds` is the complete set of identities that should remain available, not just the
 * currently visible virtualization window. Entries outside the set are pruned after commit.
 */
export function PinnedProxyScope<T extends object>({
  children,
  context,
  retainIds,
}: {
  /** Descendants that can look up retained proxies. */
  children: ReactNode
  /** Context handle created by {@link createPinnedProxyStore}. */
  context: PinnedProxyContext<T>
  /** Complete set of IDs to keep across commits. */
  retainIds: readonly string[]
}) {
  const [pinnedProxyRegistry] = useState(() => createPinnedProxyRegistry<T>())

  useLayoutEffect(() => {
    pinnedProxyRegistry.retain(retainIds)
  }, [pinnedProxyRegistry, retainIds])

  return createElement(
    context.Provider,
    { value: pinnedProxyRegistry },
    children,
  )
}

/**
 * Return the stable Valtio proxy for an ID in the nearest scope.
 *
 * The initializer returns a plain object and is only called when a proxy must be created. Without a
 * scope, the hook keeps one component-local proxy so the same hook remains useful standalone.
 *
 * @featured
 */
export function usePinnedProxy<T extends object>(
  context: PinnedProxyContext<T>,
  id: string,
  createInitialState: () => T,
): MutableProxy<T> {
  const pinnedProxyRegistry = useContext(context)
  const [localProxy] = useState<MutableProxy<T> | null>(() =>
    pinnedProxyRegistry ? null : proxy(createInitialState()),
  )

  if (pinnedProxyRegistry) {
    return pinnedProxyRegistry.get(id, createInitialState)
  }

  if (!localProxy) {
    throw new Error('PinnedProxyScope changed during the hook lifetime.')
  }

  return localProxy
}
