import * as z from 'zod/mini'
import {
  type Attachment,
  createAttachmentFromStream,
  openAttachmentStream,
  release,
} from 'onyxia/files/index.js'

/**
 * Iroh application protocol identifier for one-file transfers.
 *
 * @featured
 */
export const transferAlpn = 'onyxia-file/1'

/** Metadata shown to the recipient before accepting the file. */
export interface FileOffer {
  /** Proposed filename. */
  name: string
  /** Exact number of bytes the sender will stream. */
  size: number
  /** Media type supplied by the sender, including codec information when available. */
  mimeType?: string
}

/** Consume an approved file directly from its bounded byte stream. */
export interface StreamAcceptance {
  /** Read through end-of-stream before resolving. Honor the transfer's abort signal. */
  consume(source: ReadableStream<Uint8Array>): Promise<void>
}

const fileOfferSchema = z.object({
  name: z
    .string()
    .check(
      z.refine(
        (name) =>
          name.trim().length > 0 &&
          name.length <= 255 &&
          name !== '.' &&
          name !== '..' &&
          !/[/\\\0]/.test(name),
        'Invalid filename.',
      ),
    ),
  size: z
    .number()
    .check(
      z.refine(
        (size) => Number.isSafeInteger(size) && size >= 0,
        'The file is larger than this device allows.',
      ),
    ),
}) satisfies z.ZodMiniType<FileOffer>

/** A dedicated Iroh connection, compatible with the browser binding. */
export interface TransferConnection {
  /** Open the initiator's control stream. */
  openBi(): Promise<{
    readable: ReadableStream<Uint8Array>
    writable: WritableStream<Uint8Array>
  }>
  /** Accept the initiator's control stream. */
  acceptBi(): ReturnType<TransferConnection['openBi']>
  /** Open the sender's file stream. */
  openUni(): Promise<WritableStream<Uint8Array>>
  /** Accept the sender's file stream. */
  acceptUni(): Promise<ReadableStream<Uint8Array>>
  /** Settles when either peer closes the connection. */
  readonly closed: Promise<unknown>
  /** Close the dedicated connection and interrupt pending I/O. */
  close(): void
}

/** One side of a transfer. The host displays the invite and the guest opens it. */
export type TransferOptions = {
  /** Host waits for the guest to present the invite. */
  side: 'host' | 'guest'
  /** Shared high-entropy, single-use invite secret. */
  secret: string
  /** Maximum accepted file size in bytes. */
  maxBytes: number
  /** Closing this operation closes its dedicated connection. */
  signal?: AbortSignal
  /** Reports bytes streamed locally. */
  onProgress?(bytes: number, total: number): void
  /** Called after the invite handshake succeeds. */
  onPaired?(): void
} & (
  | {
      /** Attachment retained by the caller until the transfer settles. */ attachment: Attachment
    }
  | {
      /** Ask the recipient to accept the offered file. */ accept(
        offer: FileOffer,
      ): boolean | StreamAcceptance | Promise<boolean | StreamAcceptance>
    }
)

/** Outcome. The caller owns a received attachment and must release it. */
export type TransferResult =
  | { status: 'sent' | 'declined' | 'streamed' }
  | { status: 'received'; attachment: Attachment }

/**
 * Generate a secret to include alongside the host's Iroh ticket.
 *
 * @featured
 */
export function createTransferSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
}

/**
 * Transfer a single attachment over an already connected Iroh peer.
 * Each side must use the same invite secret and a dedicated connection.
 *
 * @featured
 */
export async function transferFile(
  connection: TransferConnection,
  options: TransferOptions,
): Promise<TransferResult> {
  const { signal, secret, maxBytes } = options
  const abort = () => connection.close()
  let received: Attachment | undefined

  signal?.addEventListener('abort', abort, { once: true })
  try {
    signal?.throwIfAborted()
    if (
      !/^[a-f0-9]{48}$/.test(secret) ||
      !Number.isSafeInteger(maxBytes) ||
      maxBytes < 0
    ) {
      throw new Error('Invalid file transfer options.')
    }

    const host = options.side === 'host'
    const control = host
      ? await connection.acceptBi()
      : await connection.openBi()

    const read = control.readable.getReader()
    const write = control.writable.getWriter()
    const encoder = new TextEncoder()
    const decoder = new TextDecoder('utf-8', { fatal: true })
    let pending = ''

    async function send(value: unknown) {
      const bytes = encoder.encode(`${JSON.stringify(value)}\n`)

      if (bytes.length > 4096) {
        throw new Error('Transfer message is too large.')
      }

      await write.write(bytes)
    }

    async function next(): Promise<unknown> {
      for (;;) {
        const end = pending.indexOf('\n')

        if (end >= 0) {
          const frame = pending.slice(0, end)

          pending = pending.slice(end + 1)
          if (encoder.encode(frame).length > 4096) {
            throw new Error('Transfer message is too large.')
          }

          return JSON.parse(frame)
        }

        const chunk = await read.read()

        if (chunk.done) {
          throw new Error('The other device disconnected.')
        }

        if (pending.length > 4096 || chunk.value.length > 8192) {
          throw new Error('Transfer message is too large.')
        }

        pending += decoder.decode(chunk.value, { stream: true })
      }
    }

    async function finishSender() {
      await send('done')
      await write.close()
      if (!(await read.read()).done) {
        throw new Error('Invalid file transfer reply.')
      }
    }

    async function finishReceiver() {
      if ((await next()) !== 'done') {
        throw new Error('Invalid file transfer reply.')
      }

      await write.close()
      // The sender closes the connection after observing our stream's EOF.
      await connection.closed
    }

    const sending = 'attachment' in options

    if (host) {
      const invitation = await next()

      if (invitation !== secret) {
        throw new Error('The file invite is invalid.')
      }

      await send(sending ? 'offer' : 'receive')
    } else {
      await send(secret)
      if ((await next()) !== (sending ? 'receive' : 'offer')) {
        throw new Error('The file invite has the wrong direction.')
      }
    }

    options.onPaired?.()

    if (sending) {
      const { attachment } = options
      const offer = validateOffer(
        {
          name: attachment.name,
          size: attachment.size,
          mimeType: attachment.mimeType,
        },
        maxBytes,
      )

      await send(offer)

      const answer = await next()

      if (answer === 'decline') {
        await finishSender()
        return { status: 'declined' }
      }

      if (answer !== 'accept') {
        throw new Error('Invalid file transfer reply.')
      }

      // The marker opens the stream even for an empty file.
      const output = await connection.openUni()
      const header = output.getWriter()

      try {
        await header.write(Uint8Array.of(1))
      } finally {
        header.releaseLock()
      }

      await openAttachmentStream(attachment, {
        maxBytes: offer.size,
        signal,
        onProgress: ({ bytesRead }) =>
          options.onProgress?.(bytesRead, offer.size),
      }).pipeTo(output, { signal })

      if ((await next()) !== 'stored') {
        throw new Error('The other device could not finish receiving the file.')
      }

      await finishSender()
      return { status: 'sent' }
    }

    const offer = validateOffer(await next(), maxBytes)

    const approved = await Promise.race([
      options.accept(offer),
      connection.closed.then(() => {
        throw new Error('The other device disconnected.')
      }),
    ])

    if (!approved) {
      await send('decline')
      await finishReceiver()
      return { status: 'declined' }
    }

    signal?.throwIfAborted()
    await send('accept')

    const input = (await connection.acceptUni()).getReader()
    let first = true
    let size = 0
    let ended = false
    const body = new ReadableStream<Uint8Array>(
      {
        async pull(controller) {
          for (;;) {
            const chunk = await input.read()

            if (chunk.done) {
              if (first || size !== offer.size) {
                throw new Error('The file transfer was incomplete.')
              }

              ended = true
              controller.close()
              return
            }

            let bytes = chunk.value

            if (first) {
              if (bytes[0] !== 1) {
                throw new Error('Invalid file transfer header.')
              }

              bytes = bytes.subarray(1)
              first = false
            }

            size += bytes.length
            if (size > offer.size) {
              throw new Error('The file exceeded its offered size.')
            }

            if (bytes.length) {
              if (approved !== true) {
                options.onProgress?.(size, offer.size)
              }

              controller.enqueue(bytes)
              return
            }
          }
        },
        cancel() {
          connection.close()
        },
      },
      { highWaterMark: 0 },
    )

    if (approved !== true) {
      await approved.consume(body)
      signal?.throwIfAborted()
      if (!ended) {
        throw new Error('The receiver stopped before the file finished.')
      }

      await send('stored')
      await finishReceiver()
      return { status: 'streamed' }
    }

    const result = await createAttachmentFromStream(offer.name, body, {
      maxBytes: offer.size,
      signal,
      onProgress: ({ bytesRead }) =>
        options.onProgress?.(bytesRead, offer.size),
    })

    if (result.status !== 'attached') {
      throw new Error('Temporary file storage is unavailable.')
    }

    received = result.attachment
    await send('stored')
    await finishReceiver()

    const attachment = received

    received = undefined
    return { status: 'received', attachment }
  } finally {
    signal?.removeEventListener('abort', abort)
    connection.close()
    if (received) {
      await release(received)
    }
  }
}

function validateOffer(value: unknown, maxBytes: number): FileOffer {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('name' in value) ||
    !('size' in value)
  ) {
    throw new Error('Invalid file offer.')
  }

  const result = fileOfferSchema.safeParse(value)

  if (!result.success) {
    if (result.error.issues.some(({ path }) => path[0] === 'name')) {
      throw new Error('Invalid filename.')
    }

    if (result.error.issues.some(({ path }) => path[0] === 'size')) {
      throw new Error('The file is larger than this device allows.')
    }

    throw new Error('Invalid file offer.')
  }

  if (result.data.size > maxBytes) {
    throw new Error('The file is larger than this device allows.')
  }

  const mimeType = 'mimeType' in value ? value.mimeType : undefined

  if (typeof mimeType === 'string' && /^[ -~]{1,128}$/.test(mimeType)) {
    return { ...result.data, mimeType }
  }

  return result.data
}
