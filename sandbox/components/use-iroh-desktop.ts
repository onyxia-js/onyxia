import { useCallback, useEffect, useRef } from 'react'
import { desktopIrohURL } from './iroh-desktop-url'
import { relayURLs } from './iroh-relays'
import { connectIrohTransport } from './iroh-view-rpc'

async function startPeer(alpns: string[], signal?: AbortSignal) {
  signal?.throwIfAborted()
  const url = desktopIrohURL()
  if (!url) {
    throw new Error('Start the sandbox with its desktop Iroh transport.')
  }

  const socket = new WebSocket(url)
  const ready = Promise.withResolvers<void>()
  const requests = new Map<
    number,
    ReturnType<typeof Promise.withResolvers<unknown>>
  >()
  let sequence = 0
  let stopped = false

  function dispose() {
    if (stopped) return
    stopped = true
    socket.close()
    const error = new Error('The desktop Iroh transport closed.')
    ready.reject(error)
    for (const request of requests.values()) request.reject(error)
    requests.clear()
  }

  socket.onerror = dispose
  socket.onclose = dispose
  socket.onmessage = ({ data }) => {
    try {
      const response = JSON.parse(String(data))
      if (response.ready) {
        ready.resolve()
      } else {
        const request = requests.get(response.id)
        if (response.error !== undefined)
          request?.reject(new Error(response.error))
        else request?.resolve(response.result)
      }
    } catch {
      dispose()
    }
  }

  async function call<T>(method: string, ...args: unknown[]): Promise<T> {
    if (stopped) throw new Error('The desktop Iroh transport closed.')
    const id = ++sequence
    const request = Promise.withResolvers<unknown>()
    requests.set(id, request)
    try {
      socket.send(JSON.stringify([id, method, args]))
      return (await request.promise) as T
    } finally {
      requests.delete(id)
    }
  }

  signal?.addEventListener('abort', dispose, { once: true })
  try {
    await ready.promise
    await call('bind', alpns, relayURLs() ?? null)
  } catch (error) {
    dispose()
    throw error
  } finally {
    signal?.removeEventListener('abort', dispose)
  }

  return { peer: connectIrohTransport(call), dispose }
}

export function useIrohEndpoint() {
  const active = useRef<(() => void) | undefined>(undefined)
  useEffect(() => () => active.current?.(), [])

  const bind = useCallback(async (alpns: string[], signal?: AbortSignal) => {
    const { peer, dispose } = await startPeer(alpns, signal)
    active.current = dispose
    return {
      ...peer,
      async close() {
        try {
          await peer.close()
        } finally {
          dispose()
          if (active.current === dispose) active.current = undefined
        }
      },
    }
  }, [])

  return { bind, transport: null }
}
