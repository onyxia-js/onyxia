import { createContext, useContext, useSyncExternalStore } from 'octane'
import type { Session, Snapshot } from './session'

export const RouteContext = createContext<null | {
  session: Session
  snapshot: Snapshot
  data: unknown
  child: unknown
}>(null)

function route() {
  const frame = useContext(RouteContext)

  if (!frame) {
    throw Error('Route hooks require an Octane route')
  }

  return frame
}

export function useRouter() {
  return route().session
}

export function useLoader(_loader?: unknown) {
  return route().data
}

export function useParams() {
  return route().snapshot.params
}

export function useSearchParams() {
  return new URLSearchParams(new URL(route().snapshot.href, 'http://localhost').search)
}

export function useNavigation() {
  const session = useRouter()

  return useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot)
}

export function Slot() {
  return route().child
}
