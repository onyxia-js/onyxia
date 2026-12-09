import { isRecord } from '../protocol.js'

const socketPath = '/.coreframe/managed-dev/socket'

export async function readCoreframeStatus(origin: string, signal: AbortSignal) {
  const url = new URL(origin)

  if (
    url.origin !== origin ||
    !['http:', 'https:'].includes(url.protocol) ||
    !(
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.hostname.endsWith('.localhost')
    )
  ) {
    throw new Error('Expected a local Coreframe app origin.')
  }

  const response = await fetch(
    new URL('/.coreframe/managed-dev/bootstrap', url),
    {
      cache: 'no-store',
      redirect: 'error',
      signal,
    },
  )

  if (!response.ok) {
    throw new Error('Coreframe control is unavailable.')
  }

  const bootstrap: unknown = await response.json()

  if (
    !isRecord(bootstrap) ||
    bootstrap.protocol !== 1 ||
    bootstrap.socket !== socketPath ||
    typeof bootstrap.token !== 'string'
  ) {
    throw new Error('Invalid Coreframe control bootstrap.')
  }

  signal.throwIfAborted()

  const { token } = bootstrap
  const endpoint = new URL(socketPath, url)

  endpoint.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  endpoint.searchParams.set('token', token)

  const socket = new WebSocket(endpoint.href, 'coreframe-control')

  let fail: () => void = () => {}

  try {
    return await new Promise<unknown>((resolve, reject) => {
      fail = () => reject(new Error('Coreframe status request ended.'))
      signal.addEventListener('abort', fail, { once: true })
      socket.onclose = fail
      socket.onerror = fail
      // The control server sends the current status when a peer connects.
      socket.onmessage = ({ data }) => {
        if (typeof data !== 'string') {
          return
        }

        try {
          const frame: unknown = JSON.parse(data)

          if (
            !isRecord(frame) ||
            frame.event !== 'coreframe:managed-dev:status'
          ) {
            return
          }

          resolve(isRecord(frame.data) ? frame.data.status : undefined)
        } catch {
          fail()
        }
      }
    })
  } finally {
    signal.removeEventListener('abort', fail)
    socket.close()
  }
}
