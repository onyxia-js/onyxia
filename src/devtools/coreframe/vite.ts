import { isRecord } from '../protocol.js'

const statusEvent = 'coreframe:managed-dev:status'
const requestEvent = 'coreframe:managed-dev:status-request'

/** Vite hot context from a Coreframe application using Vite-managed development. */
export interface CoreframeDevHotContext {
  /** Subscribe to Coreframe status updates. */
  on(event: typeof statusEvent, listener: (data: unknown) => void): void
  /** Remove a status update subscription. */
  off(event: typeof statusEvent, listener: (data: unknown) => void): void
  /** Request the latest Coreframe development status. */
  send(event: typeof requestEvent, data: { requestIds: string[] }): void
}

export function readViteStatus(
  hot: CoreframeDevHotContext,
  signal: AbortSignal,
) {
  signal.throwIfAborted()
  return new Promise<unknown>((resolve, reject) => {
    function abort() {
      cleanup()
      reject(signal.reason)
    }

    function receive(data: unknown) {
      cleanup()
      resolve(isRecord(data) ? data.status : undefined)
    }

    function cleanup() {
      hot.off(statusEvent, receive)
      signal.removeEventListener('abort', abort)
    }

    hot.on(statusEvent, receive)
    signal.addEventListener('abort', abort, { once: true })
    try {
      hot.send(requestEvent, { requestIds: [] })
    } catch (error) {
      cleanup()
      reject(error)
    }
  })
}
