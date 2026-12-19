import { pushOverlay } from './dismiss'
import { expect, mock, test } from 'bun:test'
import type { Session } from '../session'

test('native links survive startup and Android only owns Back above the root', async () => {
  const listeners = new Set<(url: string) => void>()
  const emit = (url: string) => listeners.forEach((fn) => fn(url))
  let back: ((phase: number) => void) | null = null
  const links = {
    initialURL: async () => 'sample://launch',
    subscribe(fn: (url: string) => void) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    open: mock(async (url: string) => {}),
  }

  mock.module('one-router/nativeLinks', () => ({
    nativeRouteHref: (url: string, { scheme }: { scheme: string }) =>
      url.startsWith(scheme + '://') ? '/' + url.slice(scheme.length + 3) : undefined,
  }))

  mock.module('@one/runtime/android/navigation', () => ({
    androidLinking: links,
    setAndroidBackHandler: (handler: typeof back) => {
      back = handler
    },
  }))

  Reflect.set(globalThis, 'PLATFORM', 'android')
  try {
    const { nativeNavigation } = await import('./navigation')
    const nav = await nativeNavigation({ scheme: 'sample' })

    expect(nav.href).toBe('/launch')
    emit('sample://old')
    emit('sample://latest?q=1')

    let canPop = false
    let refresh: () => void
    const stop = mock(() => {})
    const pop = mock(() => {})
    const navigate = mock(async (href: string) => {})

    nav.connect({
      getSnapshot: () => ({ href: '/launch', status: 'ready' }),
      canGoBack: () => canPop,
      subscribe(fn: () => void) {
        refresh = fn
        return stop
      },
      back: pop,
      navigate,
    } as unknown as Session)

    expect(navigate.mock.calls).toEqual([['/latest?q=1']])
    emit('foreign://ignored')
    emit('sample://launch')
    emit('sample://new')
    expect(navigate.mock.calls).toEqual([['/latest?q=1'], ['/new']])
    expect(back).toBeNull()
    canPop = true
    refresh!()

    const dispatch = back as unknown as (phase: number) => void

    dispatch(1)
    dispatch(2)
    expect(pop).not.toHaveBeenCalled()
    dispatch(3)
    expect(pop).toHaveBeenCalledTimes(1)
    canPop = false
    refresh!()
    expect(back).toBeNull()

    const dismiss = mock(() => {})
    const remove = pushOverlay(dismiss)

    expect(back).not.toBeNull()
    dispatch(3)
    expect(dismiss).toHaveBeenCalledTimes(1)
    expect(pop).toHaveBeenCalledTimes(1)
    remove()
    expect(back).toBeNull()
    nav.host.open('https://example.org')
    expect(links.open).toHaveBeenCalledWith('https://example.org')
    nav.dispose()
    expect(stop).toHaveBeenCalledTimes(1)
    expect(listeners.size).toBe(0)
  } finally {
    Reflect.deleteProperty(globalThis, 'PLATFORM')
    mock.restore()
  }
})
