import {
  type ComponentType,
  type Ref,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import script from 'iroh-peer-script'
import { encodeBytes } from './iroh-base64'
import { relayURLs } from './iroh-relays'
import { connectIrohTransport } from './iroh-view-rpc'

type ViewHandle = {
  evaluateJavaScript(source: string): void
  goBack(): void
  goForward(): void
  reload(): void
}
export type TransportViewProps = {
  source: { html: string; baseUrl: string }
  style: { height: number; width: number | '100%'; opacity: number }
  ref: Ref<ViewHandle>
  injectedJavaScript: string
  onLoadEnd(): void
  onMessage(message: string): void
  onError(error: string): void
  onProcessTerminate(): void
}
type TransportView = ComponentType<TransportViewProps>

type Response = {
  ready?: true
  id?: number
  result?: unknown
  error?: string
  transportError?: string
}
const source = {
  html: '<!doctype html><body style="background:transparent"></body>',
  baseUrl: 'http://localhost/',
}
const style = { height: 1, width: 1, opacity: 0 }

export function useIrohWebView(View: TransportView) {
  const [mounted, setMounted] = useState(false)
  const [video, setVideo] = useState(false)
  const web = useRef<ViewHandle>(null)
  const ready =
    useRef<ReturnType<typeof Promise.withResolvers<void>>>(undefined)
  const requests = useRef(
    new Map<number, ReturnType<typeof Promise.withResolvers<unknown>>>(),
  )
  const sequence = useRef(0)

  const fail = useCallback((error: string) => {
    const cause = new Error(error)
    ready.current?.reject(cause)
    ready.current = undefined
    for (const request of requests.current.values()) request.reject(cause)
    requests.current.clear()
    setMounted(false)
    setVideo(false)
  }, [])

  useEffect(() => () => fail('The transfer view closed.'), [fail])

  const call = useCallback(
    async <T,>(method: string, ...args: unknown[]): Promise<T> => {
      if (!web.current)
        throw new Error('The Iroh transport view is unavailable.')
      const request = Promise.withResolvers<unknown>()
      const id = ++sequence.current
      requests.current.set(id, request)
      try {
        web.current.evaluateJavaScript(
          `void globalThis.irohRPC(${id},${JSON.stringify(method)},${JSON.stringify(args)});`,
        )
        return (await request.promise) as T
      } finally {
        requests.current.delete(id)
      }
    },
    [],
  )

  const bind = useCallback(
    async (alpns: string[], signal?: AbortSignal) => {
      signal?.throwIfAborted()
      const abort = () => fail('The transfer was cancelled.')
      signal?.addEventListener('abort', abort, { once: true })
      try {
        if (!ready.current) {
          ready.current = Promise.withResolvers<void>()
          setMounted(true)
        }
        await ready.current.promise
        await call('bind', alpns, relayURLs() ?? null)
        const endpoint = connectIrohTransport(call)
        if (!(await call<boolean>('watchable'))) return endpoint

        const stopVideo = () => {
          setVideo(false)
          void call('resetVideo').catch(() => {})
        }
        return {
          ...endpoint,
          stopVideo,
          async watchVideo(
            source: ReadableStream<Uint8Array>,
            signal: AbortSignal,
          ) {
            signal.throwIfAborted()
            setVideo(true)
            const abortVideo = () => fail('The video transfer was cancelled.')
            signal.addEventListener('abort', abortVideo, { once: true })
            const reader = source.getReader()
            try {
              await call('videoStart')
              for (;;) {
                signal.throwIfAborted()
                const next = await reader.read()
                if (next.done) break
                const maxChunk = 48 * 1024
                for (
                  let offset = 0;
                  offset < next.value.length;
                  offset += maxChunk
                ) {
                  await call(
                    'videoBytes',
                    encodeBytes(next.value.subarray(offset, offset + maxChunk)),
                  )
                }
              }
              await call('videoFinish')
            } catch (error) {
              stopVideo()
              throw error
            } finally {
              signal.removeEventListener('abort', abortVideo)
              reader.releaseLock()
            }
          },
        }
      } finally {
        signal?.removeEventListener('abort', abort)
      }
    },
    [call, fail],
  )

  function message(raw: string) {
    let response: Response
    try {
      response = JSON.parse(raw) as Response
    } catch {
      fail('The Iroh transport sent an invalid reply.')
      return
    }
    if (response.transportError) return fail(response.transportError)
    if (response.ready) return ready.current?.resolve()
    if (response.id === undefined) return
    const request = requests.current.get(response.id)
    if (response.error !== undefined) request?.reject(new Error(response.error))
    else request?.resolve(response.result)
  }

  const transport = mounted ? (
    <View
      ref={web}
      source={source}
      style={video ? { height: 220, width: '100%', opacity: 1 } : style}
      injectedJavaScript={script}
      onLoadEnd={() =>
        web.current?.evaluateJavaScript(
          `globalThis.ReactNativeWebView.postMessage(JSON.stringify(typeof globalThis.irohRPC === 'function'
          ? { ready: true } : { transportError: 'The Iroh transport page could not start.' }));`,
        )
      }
      onMessage={message}
      onError={fail}
      onProcessTerminate={() => fail('The Iroh transport view closed.')}
    />
  ) : null

  return { bind, transport }
}
