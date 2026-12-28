import { expect, test } from 'bun:test'
import { createTransferSecret, type TransferConnection, transferFile } from 'onyxia/iroh'

test.each([false, true])(
  'an approved stream commits after consumption even with late close failure %s',
  async (lateFailure) => {
    const secret = createTransferSecret()
    const encoder = new TextEncoder()
    const decoder = new TextDecoder()
    const connectionClosed = Promise.withResolvers<void>()
    const bytes = Uint8Array.of(2, 3, 4)
    const mimeType = 'video/mp4; codecs="avc1.42c01e"'
    const messages: unknown[] = []

    const connection: TransferConnection = {
      closed: connectionClosed.promise,
      close: connectionClosed.resolve,
      async openBi() {
        throw new Error('The host accepts the guest control stream.')
      },
      async openUni() {
        throw new Error('The receiver accepts the file stream.')
      },
      async acceptBi() {
        return {
          readable: new ReadableStream<Uint8Array>({
            start(controller) {
              for (const value of [
                secret,
                { name: 'clip.mp4', size: bytes.length, mimeType },
                'done',
              ]) {
                controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`))
              }

              controller.close()
            },
          }),
          writable: new WritableStream<Uint8Array>({
            write(chunk) {
              messages.push(JSON.parse(decoder.decode(chunk)))
            },
            close() {
              if (lateFailure) {
                connectionClosed.reject(new Error('late close'))
              } else {
                connectionClosed.resolve()
              }
            },
          }),
        }
      },
      async acceptUni() {
        return new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(Uint8Array.of(1))
            controller.enqueue(bytes)
            controller.close()
          },
        })
      },
    }

    const result = await transferFile(connection, {
      side: 'host',
      secret,
      maxBytes: 3,
      accept(offer) {
        expect(offer.mimeType).toBe(mimeType)
        return {
          async consume(source) {
            expect(messages).toEqual(['receive', 'accept'])
            expect(new Uint8Array(await new Response(source).arrayBuffer())).toEqual(bytes)

            expect(messages).toEqual(['receive', 'accept'])
          },
        }
      },
    })

    expect(result).toEqual({ status: 'streamed' })
    expect(messages).toEqual(['receive', 'accept', 'stored'])
  },
)
