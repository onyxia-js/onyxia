import { decodeBytes, encodeBytes } from './iroh-base64'
import type { TransferConnection } from 'onyxia/iroh'
import type { TransferEndpoint } from './iroh-endpoint'

type Call = <T>(method: string, ...args: unknown[]) => Promise<T>

export function connectIrohTransport(call: Call): TransferEndpoint {
  const closeConnection = () => {
    void call('closeConnection').catch(() => {})
  }

  function readable(id: number) {
    return new ReadableStream<Uint8Array>(
      {
        async pull(controller) {
          const value = await call<string | null>('read', id)
          if (value === null) controller.close()
          else controller.enqueue(decodeBytes(value))
        },
        cancel: closeConnection,
      },
      { highWaterMark: 0 },
    )
  }

  function writable(id: number) {
    return new WritableStream<Uint8Array>({
      async write(bytes) {
        const chunkSize = 48 * 1024
        for (let start = 0; start < bytes.length; start += chunkSize) {
          await call<void>(
            'write',
            id,
            encodeBytes(bytes.subarray(start, start + chunkSize)),
          )
        }
      },
      close: () => call<void>('finish', id),
      abort: closeConnection,
    })
  }

  function connection(): TransferConnection {
    async function bi(open: boolean) {
      const [recv, send] = await call<[number, number]>('bi', open)
      return { readable: readable(recv), writable: writable(send) }
    }

    return {
      openBi: () => bi(true),
      acceptBi: () => bi(false),
      async openUni() {
        return writable(await call<number>('send'))
      },
      async acceptUni() {
        return readable(await call<number>('receive'))
      },
      closed: call('closed').catch(() => undefined),
      close: closeConnection,
    }
  }

  return {
    inviteTicket: () => call('inviteTicket'),
    async accept() {
      if (await call<boolean>('accept')) return connection()
    },
    async connect(ticket, protocol) {
      await call('connect', ticket, protocol)
      return connection()
    },
    close: () => call('close'),
  }
}
