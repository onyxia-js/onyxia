import { createRoot, hydrateRoot } from 'octane'
import { loaderRequestPath } from '@one/route-manifest/loaders'
import { createSession } from '../session'
import { compose } from './tree'

export async function createApp(options) {
  await options.getSetupPromise?.()

  const data = globalThis.__one_server_context__
  const session = await createSession({
    ...options,
    href: location.pathname + location.search,
    host: 'browser',
    initial: data,
    async transport(route, refetch) {
      const request = loaderRequestPath({
        pathname: route.pathname,
        search: route.match?.route.mode === 'ssr' ? route.search : undefined,
        cacheKey: options.cacheKey ?? '0',
        development: options.development ?? process.env.NODE_ENV === 'development',
        refetch,
      })

      const url = new URL(request, location.origin).href
      const { loader } = await import(url)

      if (!loader) {
        throw Error('Missing loader export in ' + request)
      }

      return loader()
    },
  })

  const app = document.getElementById('app')
  const notice = document.createElement('div')

  notice.setAttribute('role', 'status')
  document.body.appendChild(notice)

  let disposed = false
  let root
  async function render() {
    const snapshot = session.getSnapshot()

    if (snapshot.status === 'pending' || snapshot.status === 'handoff') {
      return
    }

    await Promise.all(snapshot.chain.map(({ routeId }) => options.loadRouteStyles?.(routeId)))
    if (disposed || snapshot !== session.getSnapshot()) {
      return
    }

    notice.textContent = ''
    if (snapshot.error?.kind === 'transition') {
      // A rejected transition keeps the previous tree, including local state.
      notice.textContent = 'Navigation failed. Try again.'
      session.committed(snapshot.revision)
      return
    }

    const tree = compose(snapshot, session)

    if (!root && app) {
      root = hydrateRoot(app, tree)
    } else {
      root ??= createRoot(document.body.appendChild(document.createElement('main')))
      root.render(tree)
    }

    session.committed(snapshot.revision)
    document.documentElement.dataset.ready = 'true'
  }

  function click(event) {
    if (
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }

    const link = event.target instanceof Element && event.target.closest('a[href]')

    if (
      !(link instanceof HTMLAnchorElement) ||
      link.target ||
      link.hasAttribute('download') ||
      link.origin !== location.origin ||
      link.hash
    ) {
      return
    }

    event.preventDefault()
    void session.navigate(link.pathname + link.search)
  }

  const unsubscribe = session.subscribe(render)

  document.addEventListener('click', click)
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) {
      return
    }

    disposed = true
    document.removeEventListener('click', click)
    unsubscribe()
    notice.remove()
    root?.unmount()
    session.dispose()
  })

  await render()
}
