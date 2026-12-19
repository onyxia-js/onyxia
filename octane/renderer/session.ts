import { projectRouteKey, type RouteManifest } from '@one/route-manifest'
import type { InitialRouteData } from '@one/route-manifest/loaders'
import type { RouteParams } from '@one/route-manifest/match'
import { RouteModuleCache } from 'one-cache'
import { Navigation, type Location, type NavigationHost } from 'one-router/navigation'
import { NavigationSession, subscribe } from 'one-router/navigationSession'
import { LoaderResponseError, LoaderStore, type LoaderTransport } from 'one-router/loaderStore'
import { connectBrowserHistory, currentHref, historyEntry } from 'one-router/browserHistory'

export type Frame = { key: string; routeId: string; module: unknown; data: unknown }
export type Snapshot = {
  revision: number
  href: string
  params: RouteParams
  status: 'pending' | 'ready' | 'error' | 'not-found' | 'handoff'
  chain: readonly Frame[]
  error?: { kind: 'loader' | 'transition'; routeId?: string; cause: unknown }
}

type Options = {
  routerRoot?: string
  manifest: RouteManifest
  routes: Record<string, () => unknown>
  href: string
  initial?: InitialRouteData
  transport?: LoaderTransport
  host?: NavigationHost | 'browser'
}

// Layout and page imports run concurrently. An unloaded sibling may just be slow.
class ImportFailure extends Error {
  constructor(
    readonly routeId: string,
    cause: unknown,
  ) {
    super('Route import failed', { cause })
  }
}

export type Session = Awaited<ReturnType<typeof createSession>>

export async function createSession({
  manifest,
  routes,
  routerRoot = 'app',
  href,
  initial,
  transport,
  host,
}: Options) {
  const saved = host === 'browser' ? historyEntry(window.history.state) : undefined
  const path = host === 'browser' ? currentHref() : href
  const history = saved?.unmaskOnReload ? { ...saved, href: path } : saved
  const state = new NavigationSession(manifest, path, history, initial)
  const prefix = projectRouteKey(routerRoot, '')
  const sources: Options['routes'] = Object.create(null)

  for (const key of Object.keys(routes)) {
    const file = key.startsWith(prefix) ? './' + key.slice(prefix.length) : key

    sources[file] = async () => {
      try {
        return await routes[key]()
      } catch (cause) {
        throw new ImportFailure(file, cause)
      }
    }
  }

  const modules = new RouteModuleCache(sources)
  const root = manifest.layouts.find((layout) => layout.pattern === '/')
  const loaders = new LoaderStore(modules, transport)
  const start = state.entry().location

  if (initial) {
    loaders.seed(start, initial)
  }

  loaders.retainHistory(state.state.entries)

  let target = start
  let releasePending: (() => void) | undefined
  function release() {
    releasePending?.()
    releasePending = undefined
  }

  async function prepare(location: Location) {
    target = location
    release()
    releasePending = loaders.retain(location)

    const route = location.match?.route

    if (!route) {
      if (root) {
        await modules.load(root.file)
      }

      return
    }

    const redirect = await loaders.prepare(location)

    // Seeding can satisfy the store without loading any code.
    if (!modules.getPreloaded(route)) {
      await modules.preload(route)
    }

    if (redirect === location.href) {
      throw new Error('One loader redirect loop')
    }

    return redirect
  }

  const navigation = new Navigation(manifest, path, history, prepare, modules, initial, state)
  const listeners = new Set<() => void>()
  let disposed = false
  let intent = 0
  let busy = false
  let snapshot: Snapshot = {
    revision: 0,
    href: start.href,
    params: start.params,
    status: 'pending',
    chain: [],
  }

  const startup = Promise.withResolvers<void>()
  let publishedEntry = state.entry()
  let visibleEntry = publishedEntry
  let visible = snapshot
  let acknowledged = -1
  let data = loaders.snapshot(start)

  function publish(next: Omit<Snapshot, 'revision'>, entry = state.entry()) {
    publishedEntry = entry
    if (next.status !== 'pending') {
      startup.resolve()
    }

    snapshot = { ...next, revision: snapshot.revision + 1 }
    for (const notify of listeners) {
      notify()
    }
  }

  // A stack pop can return to an initial entry that never finished preparing.
  function prepared(location: Location) {
    const route = location.match?.route

    if (!route) {
      return !root || !!modules.getLoaded(root.file)
    }

    const result = loaders.snapshot(location)

    return (
      !!modules.getPreloaded(route) &&
      result.state === 'idle' &&
      !result.redirected &&
      result.matches.length > 0 &&
      (!result.error || result.error instanceof LoaderResponseError)
    )
  }

  function settle() {
    const location = state.entry().location
    const route = location.match?.route

    data = loaders.snapshot(location)
    if (!prepared(location)) {
      // One can open an external target without replacing the redirect source.
      if (data.redirected) {
        publish({ href: location.href, params: location.params, chain: [], status: 'handoff' })
      } else {
        rejectTransition(data.error ?? new Error('Route preparation incomplete'))
      }

      return
    }

    const files = route ? [...route.layouts, route] : root ? [root] : []
    const cause = data.error
    const routeId = cause instanceof LoaderResponseError ? cause.routeId : route?.file
    // Only valid ancestors can receive props and render the loader fallback.
    const boundary = cause
      ? Math.max(
          0,
          files.findIndex((frame) => frame.file === routeId),
        )
      : files.length

    const chain = files.slice(0, boundary).map(({ file }) => ({
      key: file,
      routeId: file,
      module: modules.getLoaded(file),
      data: data.matches.find((match) => match.routeId === file)?.loaderData,
    }))

    const missing = !route || route.segments.at(-1)?.kind === 'notFound'

    publish({
      href: location.href,
      params: location.params,
      chain,
      status: cause ? 'error' : missing ? 'not-found' : 'ready',
      error: cause ? { kind: 'loader', routeId, cause } : undefined,
    })
  }

  function rejectTransition(cause: unknown) {
    publish(
      {
        ...visible,
        status: 'error',
        error:
          cause instanceof ImportFailure
            ? { kind: 'transition', routeId: cause.routeId, cause: cause.cause }
            : { kind: 'transition', routeId: target.match?.route.file, cause },
      },
      visibleEntry,
    )
  }

  // One owns the navigation intent. Also guard our own completion/error notifications,
  // since a superseded promise can still settle after One discards its result.
  async function run(action: (navigation: Navigation, current: () => boolean) => Promise<void>) {
    if (disposed) {
      return
    }

    const id = ++intent
    const current = () => !disposed && id === intent

    busy = true
    publish({ ...visible, status: 'pending', error: undefined }, visibleEntry)
    if (!current()) {
      return
    }

    try {
      await action(navigation, current)
    } catch (cause) {
      if (!current()) {
        return
      }

      release()
      busy = false
      rejectTransition(cause)
      return
    }

    if (!current()) {
      return
    }

    release()
    busy = false
    settle()
  }

  function prepareCurrent() {
    return run(async (nav, current) => {
      const redirect = await prepare(state.entry().location)

      if (current() && redirect) {
        await nav.replace(redirect)
      }
    })
  }

  const stopState = state.subscribe(() => {
    loaders.retainHistory(state.state.entries)
    if (busy) {
      return
    }

    if (prepared(state.entry().location)) {
      settle()
    } else {
      void prepareCurrent()
    }
  })

  const stopData = loaders.subscribe(() => {
    if (!busy && loaders.snapshot(state.entry().location) !== data) {
      settle()
    }
  })

  const detach =
    host === 'browser' ? connectBrowserHistory(state, run, loaders) : host && state.attach(host)

  // Browser restoration can supersede startup before its I/O completes.
  void prepareCurrent().catch(startup.reject)
  await startup.promise

  return {
    getSnapshot: () => snapshot,
    subscribe: (notify: () => void) => (disposed ? () => {} : subscribe(listeners, notify)),
    navigate: (href: string, options?: { replace?: boolean }) =>
      run((nav) => (options?.replace ? nav.replace(href) : nav.push(href))),
    canGoBack: navigation.canGoBack,
    back() {
      if (disposed) {
        return
      }

      ++intent
      busy = false
      release()
      navigation.cancelPending()
      navigation.back()
      if (!busy && snapshot.status === 'pending') {
        settle()
      }
    },
    committed(revision: number) {
      if (
        disposed ||
        snapshot.status === 'pending' ||
        snapshot.status === 'handoff' ||
        revision !== snapshot.revision ||
        revision === acknowledged
      ) {
        return
      }

      acknowledged = revision
      visible = snapshot
      visibleEntry = publishedEntry
      if (visibleEntry === state.entry()) {
        state.commit(visibleEntry)
      }
    },
    dispose() {
      if (disposed) {
        return
      }

      disposed = true
      listeners.clear()
      stopState()
      stopData()
      detach?.()
      release()
      navigation.cancelPending()
      loaders.retainHistory([])
    },
  }
}
