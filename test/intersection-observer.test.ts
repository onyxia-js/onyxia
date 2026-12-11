import { afterEach, describe, expect, test } from 'bun:test'
import {
  createVisibilityObserver,
  isVisibilityObserverSupported,
  VisibilityObserverUnsupportedError,
} from '../src/intersection-observer'

const original = globalThis.IntersectionObserver

afterEach(() => {
  globalThis.IntersectionObserver = original
})

describe('visibility observer host', () => {
  test('reports unavailable runtimes explicitly', () => {
    // Simulate SSR or a host without the API.
    globalThis.IntersectionObserver =
      undefined as unknown as typeof IntersectionObserver

    expect(isVisibilityObserverSupported()).toBe(false)
    expect(() => createVisibilityObserver(() => {})).toThrow(
      VisibilityObserverUnsupportedError,
    )
  })

  test('passes options and lifecycle calls to the host', () => {
    const calls: string[] = []
    let received: unknown
    class Host {
      constructor(_callback: unknown, options: unknown) {
        received = options
      }
      observe() {
        calls.push('observe')
      }
      unobserve() {
        calls.push('unobserve')
      }
      disconnect() {
        calls.push('disconnect')
      }
      takeRecords() {
        calls.push('takeRecords')
        return []
      }
    }

    globalThis.IntersectionObserver =
      Host as unknown as typeof IntersectionObserver

    const target = {} as Element
    const options = { root: target, rootMargin: '10px', threshold: [0, 0.5] }
    const observer = createVisibilityObserver(() => {}, options)

    observer.observe(target)
    observer.unobserve(target)
    expect(observer.takeRecords()).toEqual([])
    observer.disconnect()
    expect(received).toBe(options)
    expect(calls).toEqual(['observe', 'unobserve', 'takeRecords', 'disconnect'])
  })
})
