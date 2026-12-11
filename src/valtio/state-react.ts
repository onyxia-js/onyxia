import { useEffect } from 'react'
import { useSnapshot as valtioUseSnapshot } from 'valtio/react'

import {
  acquireProxyRoot,
  type Proxy as MutableProxy,
  type ReadonlyProxy,
  type Snapshot,
} from 'onyxia/valtio/state.js'

/**
 * Subscribe to a live proxy and activate its reachable lifecycle graph for this consumer.
 *
 * @featured
 */
export function useSnapshot<T extends object>(
  proxyObject: MutableProxy<T> | ReadonlyProxy<T>,
  options?: { sync?: boolean },
): Snapshot<T> {
  useEffect(() => acquireProxyRoot(proxyObject), [proxyObject])
  return valtioUseSnapshot(proxyObject, options) as Snapshot<T>
}
