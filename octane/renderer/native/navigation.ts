import { topOverlay, watchOverlays } from './dismiss'
import { nativeRouteHref } from 'one-router/nativeLinks'
import type { Session } from '../session'

// Subscribe before preparing the initial route so a link delivered while a
// loader is pending can still supersede the launch URL.
export async function nativeNavigation(options: { scheme?: string; href?: string }) {
  const android = PLATFORM === 'android' ? await import('@one/runtime/android/navigation') : null
  const links =
    android?.androidLinking ?? (await import('@one/runtime/one/apple-linking.ios')).appleLinkingIOS

  let session: Session | undefined
  let queued: string | undefined
  let stop: (() => void) | undefined
  const resolve = (url: string) =>
    options.scheme ? nativeRouteHref(url, { scheme: options.scheme }) : undefined

  const receive = (url: string) => {
    const href = resolve(url)

    if (!href) {
      return
    }

    if (!session) {
      queued = href
      return
    }

    const snapshot = session.getSnapshot()

    if (snapshot.href !== href || snapshot.status !== 'ready') {
      void session.navigate(href)
    }
  }

  const unsubscribe = links.subscribe(receive)
  function dispose() {
    stop?.()
    unsubscribe()
    android?.setAndroidBackHandler(null)
    session = undefined
  }

  try {
    const initial = options.href || !options.scheme ? null : await links.initialURL()
    const href = queued ?? options.href ?? ((initial && resolve(initial)) || '/')

    queued = undefined
    return {
      href,
      host: { open: (url: string) => void links.open(url).catch(console.error) },
      connect(router: Session) {
        session = router
        if (android) {
          const back = (phase: number) => {
            if (phase === 3) {
              const dismiss = topOverlay()

              if (dismiss) {
                dismiss()
              } else if (session?.canGoBack()) {
                session.back()
              }
            }
          }

          const refresh = () =>
            android.setAndroidBackHandler(topOverlay() || router.canGoBack() ? back : null)

          const unsubscribeRoute = router.subscribe(refresh)
          const unsubscribeOverlays = watchOverlays(refresh)

          stop = () => {
            unsubscribeRoute()
            unsubscribeOverlays()
          }

          refresh()
        }

        if (queued && queued !== router.getSnapshot().href) {
          void router.navigate(queued)
        }
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
