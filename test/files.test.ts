import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { One } from 'one'
import {
  attachFiles,
  borrowAttachment,
  borrowAttachmentUri,
  createAttachment,
  createAttachmentFromStream,
  downloadAttachment,
  getFileCapabilities,
  isFileError,
  listStoredFiles,
  openAttachmentStream,
  openLocalAttachment,
  openStoredFile,
  pick,
  pickMedia,
  probeFileCapabilities,
  type ReadProgress,
  readBlob,
  readBytes,
  readChunks,
  readPrefix,
  readRange,
  readText,
  release,
  releaseAll,
  removeStoredFile,
  type SaveDestinationPicker,
  saveAs,
  saveAttachmentAs,
  saveStreamAs,
  storeAttachment,
  storeFile,
  storeStream,
  suggestFileName,
} from 'onyxia/files'

const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')

const originalRevoke = URL.revokeObjectURL

afterEach(() => {
  if (originalDocument) {
    Object.defineProperty(globalThis, 'document', originalDocument)
  } else {
    Reflect.deleteProperty(globalThis, 'document')
  }

  URL.revokeObjectURL = originalRevoke
})

function chooseFiles(
  files: File[],
  open: (submit: () => void) => void = (submit) => submit(),
) {
  const revoked: string[] = []

  URL.revokeObjectURL = (uri) => {
    revoked.push(uri)
    originalRevoke(uri)
  }

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement() {
        return {
          files,
          addEventListener() {},
          onchange: undefined as (() => void) | undefined,
          click() {
            open(() => this.onchange?.())
          },
        }
      },
    },
  })

  return revoked
}

const first = new File(['abc'], 'first.txt')
const second = new File(['defg'], 'second.txt')

test('limited browser intake stops after the first excess file and closes the iterator', () => {
  chooseFiles([])

  let closed = false
  const createUri = spyOn(URL, 'createObjectURL')
  function* files() {
    try {
      yield first
      yield second
      throw new Error('Browser intake continued after exceeding maxFiles')
    } finally {
      closed = true
    }
  }

  try {
    expect(attachFiles(files(), { maxFiles: 1 })).toEqual({
      status: 'rejected',
      reason: 'too-many-files',
    })

    expect(closed).toBe(true)
    expect(createUri).not.toHaveBeenCalled()
  } finally {
    createUri.mockRestore()
  }
})

test('a single-file picker releases every attachment if the provider returns several', async () => {
  const revoked = chooseFiles([first, second])

  expect(await pick({ maxFiles: 5 })).toEqual({
    status: 'rejected',
    reason: 'too-many-files',
  })

  expect(revoked).toHaveLength(2)
  for (const uri of revoked) {
    await expect(fetch(uri)).rejects.toThrow()
  }
})

test.each([
  [{ maxFiles: 1 }, 'too-many-files'],
  [{ maxFileBytes: 3 }, 'file-too-large'],
  [{ maxTotalBytes: 6 }, 'total-too-large'],
] as const)(
  'releases the entire selection rejected by %j',
  async (limits, reason) => {
    const revoked = chooseFiles([first, second])

    expect(await pick({ multiple: true, ...limits })).toEqual({
      status: 'rejected',
      reason,
    })

    expect(new Set(revoked).size).toBe(2)
    for (const uri of revoked) {
      await expect(fetch(uri)).rejects.toThrow()
    }
  },
)

test('picker returns one owner per temporary URI in first-seen order', async () => {
  const later = new File(['abc'], 'alias.txt')
  const revoked = chooseFiles([first, second, later])
  const create = URL.createObjectURL
  const firstUri = create(first)

  URL.createObjectURL = (blob) => (blob === second ? create(blob) : firstUri)
  try {
    const result = await pick({ multiple: true, maxFiles: 2 })

    if (result.status !== 'picked') {
      throw new Error('Expected selection')
    }

    try {
      expect(result.attachments.map((attachment) => attachment.name)).toEqual([
        first.name,
        second.name,
      ])
    } finally {
      await releaseAll(result.attachments)
    }

    expect(revoked).toHaveLength(2)
    expect(revoked.filter((uri) => uri === firstUri)).toHaveLength(1)
  } finally {
    URL.createObjectURL = create
    originalRevoke(firstUri)
  }
})

test('fails closed when a requested byte limit cannot be evaluated', async () => {
  const unknownSize = new File(['abc'], 'unknown.txt')

  Object.defineProperty(unknownSize, 'size', { value: undefined })

  const revoked = chooseFiles([unknownSize])

  expect(await pick({ maxFileBytes: 3 })).toEqual({
    status: 'rejected',
    reason: 'unknown-size',
  })

  expect(revoked).toHaveLength(1)
})

test.each([-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
  'treats invalid picker byte count %s as unknown',
  async (size) => {
    const file = new File(['abc'], 'invalid-size.txt')

    Object.defineProperty(file, 'size', { value: size })

    const revoked = chooseFiles([file])

    expect(await pick({ maxFileBytes: 3 })).toEqual({
      status: 'rejected',
      reason: 'unknown-size',
    })

    const result = await pick()

    if (result.status !== 'picked') {
      throw new Error('Expected an attachment')
    }

    const [attachment] = result.attachments

    try {
      expect(attachment.size).toBeUndefined()
      expect(await readText(attachment, { maxBytes: 3 })).toBe('abc')
      await expect(
        readBytes(attachment, { maxBytes: 2 }),
      ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_TOO_LARGE')
    } finally {
      await release(attachment)
    }

    expect(revoked).toHaveLength(2)
  },
)

test('transfers ownership on exact limits and waits for an active read at release', async () => {
  const revoked = chooseFiles([first, second])
  const result = await pick({
    multiple: true,
    maxFiles: 2,
    maxFileBytes: 4,
    maxTotalBytes: 7,
  })

  expect(result.status).toBe('picked')
  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file, other] = result.attachments

  try {
    const read = readBytes(file, { maxBytes: 3 })
    const released = release(file)

    await expect(readBytes(file, { maxBytes: 3 })).rejects.toThrow('released')
    expect(await read).toEqual(new Uint8Array([97, 98, 99]))
    await Promise.all([released, release(file)])
    expect(revoked).toHaveLength(1)
  } finally {
    await Promise.all(result.attachments.map(release))
  }

  expect(other.name).toBe('second.txt')
  expect(revoked).toHaveLength(2)
})

test('chunk consumers apply backpressure and cancellation waits for pending work', async () => {
  const revoked = chooseFiles([first])
  const result = await pick()

  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = result.attachments
  const controller = new AbortController()
  const entered = Promise.withResolvers<void>()
  const resume = Promise.withResolvers<void>()
  const reading = readChunks(
    file,
    { maxBytes: 3, signal: controller.signal },
    async (bytes) => {
      expect(bytes).toEqual(new Uint8Array([97, 98, 99]))
      entered.resolve()
      await resume.promise
    },
  )

  await entered.promise

  const released = release(file)

  controller.abort()
  expect(revoked).toHaveLength(0)
  resume.resolve()
  await expect(reading).rejects.toHaveProperty('name', 'AbortError')
  await released
  expect(revoked).toHaveLength(1)
})

test('streamed bytes are bounded even when metadata understates the size', async () => {
  const wrongSize = new File(['four'], 'wrong.txt')

  Object.defineProperty(wrongSize, 'size', { value: 1 })
  chooseFiles([wrongSize])

  const result = await pick()

  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = result.attachments
  let delivered = 0

  try {
    await expect(
      readChunks(file, { maxBytes: 3 }, (bytes) => {
        delivered += bytes.byteLength
      }),
    ).rejects.toThrow(RangeError)

    expect(delivered).toBeLessThanOrEqual(3)
  } finally {
    await release(file)
  }
})

test('file capabilities distinguish server, browser downloads, and confirmed saves', () => {
  const savePicker = Object.getOwnPropertyDescriptor(
    globalThis,
    'showSaveFilePicker',
  )

  try {
    Reflect.deleteProperty(globalThis, 'document')
    Object.defineProperty(globalThis, 'showSaveFilePicker', {
      configurable: true,
      value: () => {},
    })

    expect(getFileCapabilities()).toEqual({
      pick: false,
      pickMedia: false,
      captureMedia: false,
      attachFiles: false,
      createAttachment: false,
      createAttachmentFromStream: false,
      openLocalAttachment: false,
      openStoredFile: false,
      listStoredFiles: false,
      saveAs: false,
      storeFile: false,
      download: false,
    })

    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { body: {} },
    })

    expect(getFileCapabilities()).toEqual({
      pick: true,
      pickMedia: true,
      captureMedia: true,
      attachFiles: true,
      createAttachment: true,
      createAttachmentFromStream: false,
      openLocalAttachment: false,
      openStoredFile: false,
      listStoredFiles: false,
      saveAs: true,
      storeFile: false,
      download: true,
    })

    Reflect.deleteProperty(globalThis, 'showSaveFilePicker')
    expect(getFileCapabilities()).toEqual({
      pick: true,
      pickMedia: true,
      captureMedia: true,
      attachFiles: true,
      createAttachment: true,
      createAttachmentFromStream: false,
      openLocalAttachment: false,
      openStoredFile: false,
      listStoredFiles: false,
      saveAs: false,
      storeFile: false,
      download: true,
    })
  } finally {
    if (savePicker) {
      Object.defineProperty(globalThis, 'showSaveFilePicker', savePicker)
    } else {
      Reflect.deleteProperty(globalThis, 'showSaveFilePicker')
    }
  }
})

test('browser intake uses shared limits and leaves the original file usable', async () => {
  const revoked = chooseFiles([])

  expect(attachFiles([first, second], { maxTotalBytes: 6 })).toEqual({
    status: 'rejected',
    reason: 'total-too-large',
  })

  expect(revoked).toHaveLength(0)

  const attached = attachFiles([first], { maxFileBytes: 3 })

  if (attached.status !== 'attached') {
    throw new Error('Expected attachment')
  }

  const [file] = attached.attachments

  expect(file.name).toBe(first.name)
  expect(await readBytes(file, { maxBytes: 3 })).toEqual(
    new Uint8Array([97, 98, 99]),
  )

  await release(file)
  expect(revoked).toHaveLength(1)
  expect(await first.text()).toBe('abc')
})

test('browser intake revokes URLs already created if a later file fails', () => {
  const revoked = chooseFiles([])
  const create = URL.createObjectURL

  URL.createObjectURL = (file) => {
    if (file === second) {
      throw new Error('Failed to attach second file')
    }

    return create(file)
  }

  try {
    expect(() => attachFiles([first, second])).toThrow(
      'Failed to attach second file',
    )

    expect(revoked).toHaveLength(1)
  } finally {
    URL.createObjectURL = create
  }
})

test('browser intake tries every URL cleanup and preserves both failures', async () => {
  chooseFiles([])

  const create = URL.createObjectURL
  const urls: string[] = []
  const cleanupAttempts: string[] = []
  const createError = new Error('Failed to create URL')
  const cleanupError = new Error('Failed to revoke URL')
  const third = new File(['ghi'], 'third.txt')

  URL.createObjectURL = (file) => {
    if (file === third) {
      throw createError
    }

    const uri = create(file)

    urls.push(uri)
    return uri
  }

  URL.revokeObjectURL = (uri) => {
    cleanupAttempts.push(uri)
    if (uri === urls[0]) {
      throw cleanupError
    }

    originalRevoke(uri)
  }

  try {
    let failure: unknown

    try {
      attachFiles([first, second, third])
    } catch (error) {
      failure = error
    }

    expect(failure).toBeInstanceOf(AggregateError)
    expect(failure).toMatchObject({ errors: [createError, cleanupError] })
    expect(urls).toHaveLength(2)
    expect(cleanupAttempts).toEqual(urls)
    await expect(fetch(urls[1])).rejects.toThrow()
  } finally {
    URL.createObjectURL = create
    for (const uri of urls) {
      originalRevoke(uri)
    }
  }
})

test('picker and browser intake enforce MIME policy and release rejected picks', async () => {
  const image = new File(['fixture'], 'image.png', { type: 'image/png' })
  const text = new File(['fixture'], 'note.txt', { type: 'text/plain' })
  const revoked = chooseFiles([image, text])
  const limits = { allowedMimeTypes: [' Image/* '] }
  const rejection = { status: 'rejected', reason: 'mime-type-not-allowed' }

  expect(attachFiles([image, text], limits)).toEqual(rejection)
  expect(revoked).toHaveLength(0)
  expect(await pick({ multiple: true, ...limits })).toEqual(rejection)
  expect(revoked).toHaveLength(2)

  const attached = attachFiles([image], limits)

  if (attached.status !== 'attached') {
    throw new Error('Expected attachment')
  }

  const [attachment] = attached.attachments

  expect(attachment.mimeType).toBe('image/png')
  await release(attachment)
})

test('MIME policy handles unknown types, exact matches, wildcards, and invalid configuration', async () => {
  const typed = new File(['fixture'], 'note.txt', {
    type: 'text/plain;charset=utf-8',
  })

  const revoked = chooseFiles([first])

  expect(attachFiles([first], { allowedMimeTypes: ['text/plain'] })).toEqual({
    status: 'rejected',
    reason: 'unknown-mime-type',
  })

  await expect(pick({ allowedMimeTypes: ['*/plain'] })).rejects.toThrow(
    TypeError,
  )

  expect(() => attachFiles([first], { allowedMimeTypes: [] })).toThrow(
    TypeError,
  )

  expect(revoked).toHaveLength(0)
  for (const [file, allowedMimeTypes] of [
    [typed, ['text/plain']],
    [first, ['*/*']],
  ] as const) {
    const attached = attachFiles([file], { allowedMimeTypes })

    if (attached.status !== 'attached') {
      throw new Error('Expected attachment')
    }

    await release(attached.attachments[0])
  }
})

test('pre-aborted picks never open the system picker', async () => {
  const revoked = chooseFiles([first], () => {
    throw new Error('Picker opened after cancellation')
  })

  expect(await pick({ signal: AbortSignal.abort() })).toEqual({
    status: 'cancelled',
  })

  expect(revoked).toHaveLength(0)
})

test('cancelling a pending pick retains the picker slot and discards all late files', async () => {
  let submit: () => void = () => {
    throw new Error('Picker did not open')
  }

  const revoked = chooseFiles([first, second], (complete) => {
    submit = complete
  })

  const controller = new AbortController()
  const pending = pick({ signal: controller.signal, multiple: true })

  controller.abort()
  await expect(pick()).rejects.toThrow('already open')
  expect(revoked).toHaveLength(0)
  submit()
  expect(await pending).toEqual({ status: 'cancelled' })
  expect(revoked).toHaveLength(2)
  for (const uri of revoked) {
    await expect(fetch(uri)).rejects.toThrow()
  }

  const next = pick({ multiple: true })

  submit()

  const picked = await next

  if (picked.status !== 'picked') {
    throw new Error('Expected another selection')
  }

  await Promise.all(picked.attachments.map(release))
})

test('release waits for a read even if the transport calls release during startup', async () => {
  const revoked = chooseFiles([first])
  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  const fetchBeforeRead = globalThis.fetch
  let releasing: Promise<void> | undefined

  globalThis.fetch = Object.assign(
    async (...args: Parameters<typeof fetch>) => {
      releasing = release(file)
      await Promise.resolve()
      return fetchBeforeRead(...args)
    },
    fetchBeforeRead,
  )

  try {
    expect(await readBytes(file, { maxBytes: 3 })).toEqual(
      Uint8Array.of(97, 98, 99),
    )

    expect(releasing).toBeDefined()
    await releasing
    expect(revoked).toHaveLength(1)
  } finally {
    globalThis.fetch = fetchBeforeRead
    await release(file)
  }
})

test('release waits for all URI borrowers and prevents new borrows', async () => {
  const revoked = chooseFiles([first])
  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  const a = borrowAttachmentUri(file)
  const b = borrowAttachmentUri(file)
  const releasing = release(file)

  try {
    expect(() => borrowAttachmentUri(file)).toThrow('released')
    expect(await (await fetch(a.uri)).text()).toBe('abc')
    a.release()
    a.release()
    expect(await (await fetch(b.uri)).text()).toBe('abc')
    expect(revoked).toHaveLength(0)
  } finally {
    a.release()
    b.release()
    await releasing
  }

  expect(revoked).toEqual([a.uri])
  await expect(fetch(a.uri)).rejects.toThrow()
})

test('a bounded range reads from the requested offset and falls back when Range is ignored', async () => {
  chooseFiles([new File(['abcdefgh'], 'range.txt')])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [attachment] = selected.attachments
  const fetchAttachment = globalThis.fetch
  const progress: number[] = []
  const chunk = (text: string) => new TextEncoder().encode(text)

  try {
    expect(await readRange(attachment, 2, { maxBytes: 3 })).toEqual(
      chunk('cde'),
    )

    expect(await readRange(attachment, 7, { maxBytes: 2 })).toEqual(chunk('h'))
    expect(await readRange(attachment, 9, { maxBytes: 2 })).toHaveLength(0)
    await expect(
      readRange(attachment, -1, { maxBytes: 1 }),
    ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_INVALID_LIMIT')

    globalThis.fetch = async (_uri, options) => {
      expect(new Headers(options?.headers).get('Range')).toBe('bytes=3-4')

      return new Response(
        new ReadableStream({
          start(output) {
            output.enqueue(chunk('ab'))
            output.enqueue(chunk('cde'))
            output.enqueue(chunk('fgh'))
            output.close()
          },
        }),
      )
    }

    expect(
      await readRange(attachment, 3, {
        maxBytes: 2,
        onProgress: ({ bytesRead }) => progress.push(bytesRead),
      }),
    ).toEqual(chunk('de'))

    expect(progress).toEqual([2])

    let discarded = false

    globalThis.fetch = async (_uri, options) => {
      if (new Headers(options?.headers).has('Range')) {
        return new Response(
          new ReadableStream<Uint8Array>({
            cancel() {
              discarded = true
            },
          }),
          { status: 206, headers: { 'Content-Range': 'bytes 0-1/8' } },
        )
      }

      return new Response(chunk('abcdefgh'))
    }

    expect(await readRange(attachment, 3, { maxBytes: 2 })).toEqual(chunk('de'))
    expect(discarded).toBe(true)

    for (const status of [200, 416]) {
      let requests = 0
      let pulls = 0
      let cancelled = false

      globalThis.fetch = async () => {
        requests++
        return new Response(
          new ReadableStream<Uint8Array>(
            {
              pull(output) {
                pulls++
                output.close()
              },
              cancel() {
                cancelled = true
              },
            },
            { highWaterMark: 0 },
          ),
          {
            status,
            headers:
              status === 200
                ? { 'Content-Length': '8' }
                : { 'Content-Range': 'bytes */8' },
          },
        )
      }

      expect(await readRange(attachment, 8, { maxBytes: 2 })).toHaveLength(0)
      expect(requests).toBe(1)
      expect(pulls).toBe(0)
      expect(cancelled).toBe(true)
    }
  } finally {
    globalThis.fetch = fetchAttachment
    await release(attachment)
  }
})

test('a pending prefix read retains its initial size limit from a getter', async () => {
  chooseFiles([first])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [attachment] = selected.attachments
  let maxBytes = 1

  class Options {
    get maxBytes() {
      return maxBytes
    }
  }

  try {
    const pending = readPrefix(attachment, new Options())

    maxBytes = 3
    expect(await pending).toEqual(Uint8Array.of(97))
  } finally {
    await release(attachment)
  }
})

test('text reads decode UTF-8 across chunk boundaries and retain the byte limit', async () => {
  const bytes = new TextEncoder().encode('駅🙂')

  chooseFiles([new File([bytes], 'utf8.txt')])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  const originalFetch = globalThis.fetch

  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          for (const byte of bytes) {
            controller.enqueue(Uint8Array.of(byte))
          }

          controller.close()
        },
      }),
    )

  try {
    expect(await readText(file, { maxBytes: bytes.length })).toBe('駅🙂')
    await expect(
      readText(file, { maxBytes: bytes.length - 1 }),
    ).rejects.toThrow(RangeError)
  } finally {
    globalThis.fetch = originalFetch
    await release(file)
  }
})

test('text reads accept a runtime encoding label', async () => {
  chooseFiles([new File([Uint8Array.of(0x63, 0x61, 0x66, 0xe9)], 'legacy.csv')])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments

  try {
    expect(
      await readText(file, { maxBytes: 4, encoding: 'windows-1252' }),
    ).toBe('café')

    await expect(
      readText(file, { maxBytes: 4, encoding: 'unknown-encoding' }),
    ).rejects.toThrow(RangeError)
  } finally {
    await release(file)
  }
})

test('text reads can reject malformed UTF-8', async () => {
  chooseFiles([new File([Uint8Array.of(0xc3)], 'invalid.txt')])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments

  try {
    expect(await readText(file, { maxBytes: 1 })).toBe('�')
    await expect(readText(file, { maxBytes: 1, fatal: true })).rejects.toThrow(
      TypeError,
    )
  } finally {
    await release(file)
  }
})

test('progress follows delivery and never includes an over-limit chunk', async () => {
  const unknownSize = new File(['abc'], 'unknown.txt')

  Object.defineProperty(unknownSize, 'size', { value: undefined })
  chooseFiles([unknownSize])

  const result = await pick()

  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = result.attachments
  const originalFetch = globalThis.fetch

  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(Uint8Array.of(1, 2))
          controller.enqueue(Uint8Array.of(3, 4))
          controller.close()
        },
      }),
    )

  let delivered = 0
  const progress: ReadProgress[] = []

  try {
    await expect(
      readChunks(
        file,
        {
          maxBytes: 3,
          onProgress(event) {
            expect(event.bytesRead).toBe(delivered)
            progress.push(event)
          },
        },
        async (chunk) => {
          await Promise.resolve()
          delivered += chunk.byteLength
        },
      ),
    ).rejects.toThrow(RangeError)

    expect(progress).toEqual([{ bytesRead: 2, reportedSize: undefined }])
  } finally {
    globalThis.fetch = originalFetch
    await release(file)
  }
})

test('progress can cancel a read without reporting more bytes', async () => {
  chooseFiles([first])

  const result = await pick()

  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = result.attachments
  const controller = new AbortController()
  const progress: ReadProgress[] = []

  try {
    await expect(
      readBytes(file, {
        maxBytes: 3,
        signal: controller.signal,
        onProgress(event) {
          progress.push(event)
          controller.abort()
        },
      }),
    ).rejects.toHaveProperty('name', 'AbortError')

    expect(progress).toEqual([{ bytesRead: 3, reportedSize: 3 }])
  } finally {
    await release(file)
  }
})

test('streamed and buffered saves share the dialog slot until commit', async () => {
  chooseFiles([
    new File(['abc'], 'first\\part.txt', { type: 'text/plain;charset=utf-8' }),
  ])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    'showSaveFilePicker',
  )

  const closing = Promise.withResolvers<void>()
  const committed = Promise.withResolvers<void>()
  const output: number[] = []
  let dialogs = 0

  Object.defineProperty(globalThis, 'showSaveFilePicker', {
    configurable: true,
    value: async ({
      suggestedName,
      types,
    }: {
      suggestedName: string
      types: unknown
    }) => {
      dialogs++
      expect(suggestedName).toBe('first_part.txt')
      expect(types).toEqual([{ accept: { 'text/plain': ['.txt'] } }])
      return {
        async createWritable() {
          return {
            async write(bytes: Uint8Array) {
              output.push(...bytes)
            },
            async close() {
              closing.resolve()
              await committed.promise
            },
            async abort() {},
          }
        },
      }
    },
  })

  try {
    await expect(saveAttachmentAs(file, { maxBytes: 2 })).rejects.toThrow(
      RangeError,
    )

    await expect(
      saveAttachmentAs(file, { maxBytes: 3, name: 'folder/file.txt' }),
    ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_INVALID_NAME')

    expect(dialogs).toBe(0)

    const saving = saveAttachmentAs(file, { maxBytes: 3 })

    try {
      await Promise.race([closing.promise, saving])
      expect(output).toEqual([97, 98, 99])
      await expect(saveAs('other.txt', new Uint8Array())).rejects.toThrow(
        'already active',
      )
    } finally {
      committed.resolve()
      expect(await saving).toBe('saved')
    }

    expect(dialogs).toBe(1)
  } finally {
    if (original) {
      Object.defineProperty(globalThis, 'showSaveFilePicker', original)
    } else {
      Reflect.deleteProperty(globalThis, 'showSaveFilePicker')
    }

    await release(file)
  }
})

test('files errors expose stable codes while preserving error classes', async () => {
  chooseFiles([first])

  const result = await pick()

  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = result.attachments
  const tooLarge = await readBytes(file, { maxBytes: 2 }).catch(
    (error: unknown) => error,
  )

  expect(tooLarge).toBeInstanceOf(RangeError)
  expect(isFileError(tooLarge)).toBe(true)
  expect(tooLarge).toHaveProperty('code', 'E_ONYXIA_FILE_TOO_LARGE')
  await expect(
    readBytes(file, { maxBytes: 3, signal: AbortSignal.abort() }),
  ).rejects.toMatchObject({
    name: 'AbortError',
    code: 'E_ONYXIA_FILE_ABORTED',
  })

  await release(file)
  await expect(readBytes(file, { maxBytes: 3 })).rejects.toHaveProperty(
    'code',
    'E_ONYXIA_FILE_RELEASED',
  )

  expect(isFileError(new Error('Unrelated platform failure'))).toBe(false)
})

test('browser download hands off the existing URL and holds it through early release', async () => {
  const revoked = chooseFiles([new File(['abc'], 'first\\part.txt')])
  const result = await pick()

  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = result.attachments
  const anchor = { href: '', download: '', click() {}, remove() {} }

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: { body: { append() {} }, createElement: () => anchor },
  })

  const originalTimeout = globalThis.setTimeout
  const timers: (() => void)[] = []

  globalThis.setTimeout = ((callback: () => void, delay: number) => {
    expect(delay).toBe(60_000)
    timers.push(callback)
  }) as typeof setTimeout

  try {
    expect(downloadAttachment(file)).toBe('requested')
  } finally {
    globalThis.setTimeout = originalTimeout
  }

  const releasing = release(file)

  try {
    expect(file.name).toBe('first\\part.txt')
    expect(anchor.download).toBe('first_part.txt')
    expect(await (await fetch(anchor.href)).text()).toBe('abc')
    expect(revoked).toHaveLength(0)
  } finally {
    for (const finish of timers) {
      finish()
    }

    await releasing
  }

  expect(revoked).toEqual([anchor.href])
})

test('stored-file inventory reports unavailable storage explicitly', async () => {
  Reflect.deleteProperty(globalThis, 'document')

  expect(await listStoredFiles()).toEqual({ status: 'unsupported' })
})

test('browser capabilities require a writable handle for storing and still allow reopening', async () => {
  const navigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const FileSystemFileHandle = Object.getOwnPropertyDescriptor(
    globalThis,
    'FileSystemFileHandle',
  )

  let denyStorage = false
  let writerFailure: Error | undefined
  let abortOnCommit: (() => void) | undefined
  let readStoredFile = async () => file
  const file = new File(['abc'], 'existing.txt')
  const storageDenied = new DOMException('Storage denied', 'SecurityError')
  const written: number[] = []
  const directory = {
    removeEntry: mock(async (_id: string) => {}),
    async getDirectoryHandle() {
      return directory
    },
    async getFileHandle() {
      return {
        async createWritable() {
          return {
            async write(bytes: Uint8Array) {
              if (writerFailure) {
                throw writerFailure
              }

              written.push(...bytes)
            },
            async close() {
              abortOnCommit?.()
            },
            async abort() {},
          }
        },
        async getFile() {
          return readStoredFile()
        },
      }
    },
  }

  const revoked = chooseFiles([])

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      storage: {
        async getDirectory() {
          if (denyStorage) {
            throw storageDenied
          }

          return directory
        },
      },
    },
  })

  Object.defineProperty(globalThis, 'FileSystemFileHandle', {
    configurable: true,
    value: class {},
  })

  try {
    expect(getFileCapabilities()).toMatchObject({
      createAttachment: true,
      createAttachmentFromStream: false,
      openStoredFile: true,
      listStoredFiles: true,
      storeFile: false,
    })

    denyStorage = true
    expect(await probeFileCapabilities()).toMatchObject({
      createAttachment: true,
      createAttachmentFromStream: false,
      openStoredFile: false,
      listStoredFiles: false,
      storeFile: false,
    })

    denyStorage = false
    expect(await storeFile('generated.txt', new Uint8Array())).toEqual({
      status: 'unsupported',
    })

    const record = {
      uri: 'opfs://one/documents/onyxia-files/00000000-0000-0000-0000-000000000001',
      name: 'existing.txt',
      size: 3,
      media: { kind: 'image' as const, width: 320, height: 240 },
    }

    const entered = Promise.withResolvers<void>()
    const resume = Promise.withResolvers<File>()
    const controller = new AbortController()

    readStoredFile = () => {
      entered.resolve()
      return resume.promise
    }

    const reopening = openStoredFile(record, { signal: controller.signal })

    await entered.promise
    expect(await removeStoredFile(record)).toBe('busy')
    controller.abort()
    resume.resolve(file)
    await expect(reopening).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_ABORTED',
    )

    expect(revoked).toHaveLength(0)

    const editable = { ...record, media: { ...record.media } }
    const opening = openStoredFile(editable)

    editable.uri = 'https://invalid.example/elsewhere'
    editable.name = 'renamed.txt'
    editable.media.width = 640

    const existing = await opening

    if (existing.status !== 'opened') {
      throw new Error('Expected existing file')
    }

    try {
      expect(existing.attachment.name).toBe(record.name)
      expect(existing.attachment.media).toEqual(record.media)
      expect(await readText(existing.attachment, { maxBytes: 3 })).toBe('abc')
    } finally {
      await release(existing.attachment)
    }

    const inventoryEntry = {
      id: '00000000-0000-0000-0000-000000000001',
      uri: record.uri,
    }

    const recovered = await openStoredFile(inventoryEntry)

    if (recovered.status !== 'opened') {
      throw new Error('Expected recovery from the inventory entry')
    }

    try {
      expect(recovered.attachment.name).toBe(inventoryEntry.id)
      expect(recovered.attachment.media).toBeUndefined()
      expect(await readText(recovered.attachment, { maxBytes: 3 })).toBe('abc')
    } finally {
      await release(recovered.attachment)
    }

    const removal = { ...record }
    const removing = removeStoredFile(removal)

    removal.uri = 'https://invalid.example/elsewhere'
    expect(await removing).toBe('missing')

    Object.defineProperty(globalThis, 'FileSystemFileHandle', {
      configurable: true,
      value: class {
        createWritable() {}
      },
    })

    expect(await probeFileCapabilities()).toMatchObject({
      createAttachment: true,
      createAttachmentFromStream: true,
      openStoredFile: true,
      listStoredFiles: true,
      storeFile: true,
    })

    const generated = await createAttachmentFromStream(
      'draft.txt',
      new ReadableStream({ start: (controller) => controller.close() }),
      { maxBytes: 3 },
    )

    if (generated.status !== 'attached') {
      throw new Error('Expected a streamed browser attachment')
    }

    const revoke = URL.revokeObjectURL
    const revokeFailure = new Error('Could not revoke the draft URL')

    URL.revokeObjectURL = () => {
      throw revokeFailure
    }

    try {
      await expect(release(generated.attachment)).rejects.toBe(revokeFailure)
      expect(directory.removeEntry).toHaveBeenCalledTimes(1)
    } finally {
      URL.revokeObjectURL = revoke
      await release(generated.attachment)
    }

    expect(directory.removeEntry).toHaveBeenCalledTimes(1)

    chooseFiles([first])

    const selected = await pick()

    if (selected.status !== 'picked') {
      throw new Error('Expected a file to store')
    }

    const [attachment] = selected.attachments
    const allocateId = spyOn(crypto, 'randomUUID')

    try {
      await expect(
        storeAttachment(attachment, { maxBytes: -1 }),
      ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_INVALID_LIMIT')

      await expect(
        storeAttachment(attachment, { maxBytes: 2 }),
      ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_TOO_LARGE')

      const reason = new Error('The upload was cancelled')

      await expect(
        storeAttachment(attachment, {
          maxBytes: 3,
          signal: AbortSignal.abort(reason),
        }),
      ).rejects.toMatchObject({ code: 'E_ONYXIA_FILE_ABORTED', cause: reason })

      expect(allocateId).not.toHaveBeenCalled()
    } finally {
      allocateId.mockRestore()
    }

    const copying = storeAttachment(attachment, { maxBytes: 3 })
    const releasing = release(attachment)

    try {
      expect(await copying).toMatchObject({
        status: 'stored',
        file: { name: first.name, size: 3 },
      })

      expect(written.splice(0)).toEqual([97, 98, 99])
    } finally {
      await releasing
    }

    const source = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([1]))
        controller.enqueue(new Uint8Array([2, 3]))
        controller.close()
      },
    })

    const progress: number[] = []

    await expect(
      storeStream('generated.txt', source, {
        maxBytes: 3,
        signal: AbortSignal.abort(),
      }),
    ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_ABORTED')

    expect(source.locked).toBe(false)
    expect(written).toEqual([])

    const committing = new AbortController()

    abortOnCommit = () => committing.abort()

    const stored = await storeStream('generated.txt', source, {
      signal: committing.signal,
      maxBytes: 3,
      onProgress: ({ bytesRead }) => progress.push(bytesRead),
    })

    expect(stored).toMatchObject({
      status: 'stored',
      file: { name: 'generated.txt', size: 3 },
    })

    expect(progress).toEqual([1, 3])
    expect(written).toEqual([1, 2, 3])
    expect(source.locked).toBe(false)

    writerFailure = new DOMException('No space remaining', 'QuotaExceededError')
    await expect(
      storeFile('failed.txt', new Uint8Array([3])),
    ).rejects.toMatchObject({
      code: 'E_ONYXIA_FILE_STORE_FAILED',
      cause: writerFailure,
    })

    const sourceFailure = new Error('The producer stopped')
    const failedSource = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(sourceFailure)
      },
    })

    const interrupted = new AbortController()
    const interruptedSource = new ReadableStream<Uint8Array>(
      { pull: () => interrupted.abort() },
      { highWaterMark: 0 },
    )

    const inspectOutput = spyOn(One.FileSystem, 'getInfo').mockRejectedValue(
      new DOMException('Storage denied', 'SecurityError'),
    )

    try {
      denyStorage = true
      try {
        await expect(
          storeFile('denied.txt', Uint8Array.of(1)),
        ).rejects.toMatchObject({
          code: 'E_ONYXIA_FILE_STORE_FAILED',
          cause: storageDenied,
        })

        let pulled = false
        const pendingSource = new ReadableStream<Uint8Array>(
          {
            pull() {
              pulled = true
            },
          },
          { highWaterMark: 0 },
        )

        const creation = new AbortController()
        const reason = new Error('The draft was closed')
        const creating = createAttachmentFromStream(
          'draft.txt',
          pendingSource,
          {
            maxBytes: 3,
            signal: creation.signal,
          },
        )

        creation.abort(reason)
        await expect(creating).rejects.toMatchObject({
          code: 'E_ONYXIA_FILE_ABORTED',
          cause: reason,
        })

        expect(pulled).toBe(false)
        expect(pendingSource.locked).toBe(false)
      } finally {
        denyStorage = false
      }

      await expect(
        storeStream('failed.txt', failedSource, { maxBytes: 3 }),
      ).rejects.toBe(sourceFailure)

      await expect(
        storeStream('cancelled.txt', interruptedSource, {
          maxBytes: 3,
          signal: interrupted.signal,
        }),
      ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_ABORTED')

      expect(inspectOutput).not.toHaveBeenCalled()
      expect(interruptedSource.locked).toBe(false)
    } finally {
      inspectOutput.mockRestore()
    }
  } finally {
    if (navigator) {
      Object.defineProperty(globalThis, 'navigator', navigator)
    } else {
      Reflect.deleteProperty(globalThis, 'navigator')
    }

    if (FileSystemFileHandle) {
      Object.defineProperty(
        globalThis,
        'FileSystemFileHandle',
        FileSystemFileHandle,
      )
    } else {
      Reflect.deleteProperty(globalThis, 'FileSystemFileHandle')
    }
  }
})

test("media picks return owned references with One's media metadata", async () => {
  const photo = new File(['fixture'], 'photo.jpg', { type: 'image/jpeg' })
  const revoked = chooseFiles([photo])
  const result = await pickMedia({ mediaTypes: 'images', maxFileBytes: 7 })

  if (result.status !== 'picked') {
    throw new Error('Expected media selection')
  }

  const [file] = result.attachments

  try {
    expect(file).toMatchObject({
      name: 'photo.jpg',
      size: 7,
      mimeType: 'image/jpeg',
    })

    expect(await readText(file, { maxBytes: 7 })).toBe('fixture')
  } finally {
    await release(file)
  }

  expect(revoked).toHaveLength(1)
})

test('abandoned media picks share the picker slot and release late files', async () => {
  const photo = new File(['fixture'], 'photo.jpg', { type: 'image/jpeg' })
  const opened = Promise.withResolvers<() => void>()
  const revoked = chooseFiles([photo], opened.resolve)
  const controller = new AbortController()
  const selection = pickMedia({ signal: controller.signal })
  const submit = await opened.promise

  await expect(pick()).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_BUSY')
  controller.abort()
  submit()
  expect(await selection).toEqual({ status: 'cancelled' })
  expect(revoked).toHaveLength(1)
})

test('media records omit unknown dimensions and preserve video duration in milliseconds', async () => {
  const video = new File(['fixture'], 'clip.mp4', { type: 'video/mp4' })

  chooseFiles([video])

  const document = globalThis.document as unknown as {
    createElement(tag?: string): unknown
  }

  const input = document.createElement

  document.createElement = (tag) =>
    tag === 'video'
      ? {
          videoWidth: 0,
          videoHeight: 720,
          duration: 1.25,
          onloadedmetadata: undefined as (() => void) | undefined,
          set src(_uri: string) {
            this.onloadedmetadata?.()
          },
        }
      : input()

  const result = await pickMedia({ mediaTypes: 'videos' })

  if (result.status !== 'picked') {
    throw new Error('Expected video selection')
  }

  const [file] = result.attachments

  try {
    expect(file.media).toEqual({
      kind: 'video',
      height: 720,
      durationMs: 1250,
    })

    expect(Object.isFrozen(file.media)).toBe(true)
  } finally {
    await release(file)
  }
})

test('cancelled generated saves avoid committing buffered bytes', async () => {
  chooseFiles([])

  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    'showSaveFilePicker',
  )

  const started = Promise.withResolvers<void>()
  const finishWrite = Promise.withResolvers<void>()
  let dialogs = 0
  let commits = 0
  let discarded = 0

  Object.defineProperty(globalThis, 'showSaveFilePicker', {
    configurable: true,
    value: async () => {
      dialogs++

      return {
        async createWritable() {
          return {
            async write() {
              started.resolve()
              await finishWrite.promise
            },
            async close() {
              commits++
            },
            async abort() {
              discarded++
            },
          }
        },
      }
    },
  })

  const bytes = new Uint8Array([1, 2, 3])

  try {
    await expect(
      saveAs('report.pdf', bytes, { signal: AbortSignal.abort() }),
    ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_ABORTED')

    expect(dialogs).toBe(0)

    const controller = new AbortController()
    const saving = saveAs('report.pdf', bytes, { signal: controller.signal })

    await Promise.race([started.promise, saving])
    controller.abort()
    finishWrite.resolve()
    await expect(saving).rejects.toHaveProperty('name', 'AbortError')
    expect(commits).toBe(0)
    expect(discarded).toBe(1)
    expect(await saveAs('report.pdf', bytes)).toBe('saved')
    expect(commits).toBe(1)
  } finally {
    finishWrite.resolve()

    if (original) {
      Object.defineProperty(globalThis, 'showSaveFilePicker', original)
    } else {
      Reflect.deleteProperty(globalThis, 'showSaveFilePicker')
    }
  }
})

test('stream export waits for a destination and aborts on overflow', async () => {
  chooseFiles([])

  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    'showSaveFilePicker',
  )

  const written: number[] = []
  let dismissed = true
  let closed = 0
  let aborted = 0

  Object.defineProperty(globalThis, 'showSaveFilePicker', {
    configurable: true,
    value: async () => {
      if (dismissed) {
        throw new DOMException('Dismissed', 'AbortError')
      }

      return {
        async createWritable() {
          return {
            async write(bytes: Uint8Array) {
              written.push(...bytes)
            },
            async close() {
              closed++
            },
            async abort() {
              aborted++
            },
          }
        },
      }
    },
  })

  let pulls = 0
  let cancellation: unknown
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        controller.enqueue(new Uint8Array([++pulls]))
      },
      cancel(reason: unknown) {
        cancellation = reason
      },
    },
    { highWaterMark: 0 },
  )

  try {
    expect(await saveStreamAs('generated.txt', stream, { maxBytes: 1 })).toBe(
      'cancelled',
    )

    expect(pulls).toBe(0)
    expect(stream.locked).toBe(false)

    dismissed = false

    let maxBytes = 1

    class Options {
      get maxBytes() {
        return maxBytes
      }
    }

    const pending = saveStreamAs('generated.txt', stream, new Options())

    maxBytes = 2
    await expect(pending).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_TOO_LARGE',
    )

    expect(written).toEqual([1])
    expect(closed).toBe(0)
    expect(aborted).toBe(1)
    expect(cancellation).toHaveProperty('code', 'E_ONYXIA_FILE_TOO_LARGE')
    expect(stream.locked).toBe(false)
  } finally {
    if (original) {
      Object.defineProperty(globalThis, 'showSaveFilePicker', original)
    } else {
      Reflect.deleteProperty(globalThis, 'showSaveFilePicker')
    }
  }
})

test('attachment streams deliver exact bytes and remain lazy until first read', async () => {
  chooseFiles([first])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  const progress: number[] = []

  try {
    const stream = openAttachmentStream(file, {
      maxBytes: 3,
      onProgress: ({ bytesRead }) => progress.push(bytesRead),
    })

    expect(progress).toEqual([])
    expect(await new Response(stream).text()).toBe('abc')
    expect(progress).toEqual([3])

    const unused = openAttachmentStream(file, { maxBytes: 3 })

    await release(file)
    await expect(unused.getReader().read()).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_RELEASED',
    )
  } finally {
    await release(file)
  }
})

test('aborting an attachment stream unblocks release while the consumer is idle', async () => {
  const originalFetch = globalThis.fetch

  chooseFiles([first])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  let cancellation: unknown

  globalThis.fetch = Object.assign(
    async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new Uint8Array([1]))
            controller.enqueue(new Uint8Array([2]))
          },
          cancel(reason: unknown) {
            cancellation = reason
          },
        }),
      ),
    originalFetch,
  )

  try {
    const controller = new AbortController()
    const stream = openAttachmentStream(file, {
      maxBytes: 3,
      signal: controller.signal,
    })

    const reader = stream.getReader()

    expect(await reader.read()).toEqual({
      done: false,
      value: new Uint8Array([1]),
    })

    const releasing = release(file)

    const reason = new Error('The upload was cancelled')
    let closeError: unknown

    void reader.closed.catch((error: unknown) => {
      closeError = error
    })

    controller.abort(reason)
    await releasing
    expect(cancellation).toBe(reason)
    expect(closeError).toMatchObject({
      cause: reason,
      name: 'AbortError',
      code: 'E_ONYXIA_FILE_ABORTED',
    })

    await expect(reader.read()).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_ABORTED',
    )
  } finally {
    globalThis.fetch = originalFetch
    await release(file)
  }
})

test('bounded attachment blobs retain multipart bytes and type after release', async () => {
  const bytes = Uint8Array.of(0, 127, 255)
  const source = new File([bytes], 'attachment.bin', {
    type: 'application/octet-stream',
  })

  chooseFiles([source])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  const form = new FormData()

  try {
    await expect(readBlob(file, { maxBytes: 2 })).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_TOO_LARGE',
    )

    await expect(
      readBlob(file, { maxBytes: 3, signal: AbortSignal.abort() }),
    ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_ABORTED')

    const blob = await readBlob(file, { maxBytes: 3 })

    form.append('attachment', blob, file.name)
  } finally {
    await release(file)
  }

  using server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      const data = await request.formData()
      const attachment = data.get('attachment')

      if (!(attachment instanceof File)) {
        return new Response(null, { status: 400 })
      }

      return Response.json({
        method: request.method,
        name: attachment.name,
        type: attachment.type,
        bytes: [...new Uint8Array(await attachment.arrayBuffer())],
      })
    },
  })

  const uploaded = await fetch(server.url, { method: 'POST', body: form })

  expect(uploaded.ok).toBe(true)
  expect(await uploaded.json()).toEqual({
    method: 'POST',
    name: source.name,
    type: source.type,
    bytes: [...bytes],
  })
})

test('a locked source fails before opening a save dialog', async () => {
  const source = new ReadableStream<Uint8Array>()
  const reader = source.getReader()
  let opened = false

  try {
    await expect(
      saveStreamAs('report.txt', source, {
        maxBytes: 3,
        destinationPicker: async () => {
          opened = true
          return 'cancelled'
        },
      }),
    ).rejects.toThrow(TypeError)

    expect(opened).toBe(false)
    expect(source.locked).toBe(true)
  } finally {
    reader.releaseLock()
  }
})

test('an app destination exports bytes without a built-in picker and can roll back overflow', async () => {
  Reflect.deleteProperty(globalThis, 'document')
  expect(getFileCapabilities().saveAs).toBe(false)

  const controller = new AbortController()
  const closed = Promise.withResolvers<void>()
  const commit = Promise.withResolvers<void>()
  let destination = [0]
  let aborted = 0
  const destinationPicker: SaveDestinationPicker = async ({
    suggestedName,
    signal,
  }) => {
    expect(suggestedName).toBe('generated.txt')
    expect(signal).toBe(controller.signal)

    return {
      async createWritable() {
        const staged: number[] = []

        return {
          async write(bytes) {
            staged.push(...bytes)
          },
          async close() {
            closed.resolve()
            await commit.promise
            destination = staged
          },
          async abort() {
            aborted++
          },
        }
      },
    }
  }

  const saving = saveAs('generated.txt', new Uint8Array([1, 2, 3]), {
    signal: controller.signal,
    destinationPicker,
  })

  try {
    await Promise.race([closed.promise, saving])
    expect(destination).toEqual([0])
  } finally {
    commit.resolve()
  }

  expect(await saving).toBe('saved')
  expect(destination).toEqual([1, 2, 3])

  let bytesProduced = 0
  const source = new ReadableStream<Uint8Array>(
    {
      pull(writer) {
        writer.enqueue(new Uint8Array([++bytesProduced]))
      },
    },
    { highWaterMark: 0 },
  )

  expect(
    await saveStreamAs('generated.txt', source, {
      maxBytes: 1,
      destinationPicker: async () => 'unsupported',
    }),
  ).toBe('unsupported')

  expect(bytesProduced).toBe(0)

  await expect(
    saveStreamAs('generated.txt', source, {
      maxBytes: 1,
      signal: controller.signal,
      destinationPicker,
    }),
  ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_TOO_LARGE')

  expect(destination).toEqual([1, 2, 3])
  expect(aborted).toBe(1)
  expect(source.locked).toBe(false)
})

test('an unreadable browser attachment cancels the rejected response body', async () => {
  chooseFiles([first])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  const originalFetch = globalThis.fetch
  let cancelled = false

  globalThis.fetch = Object.assign(
    async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          cancel() {
            cancelled = true
            throw new Error('The source failed to cancel')
          },
        }),
        { status: 403 },
      ),
    originalFetch,
  )

  try {
    await expect(readBytes(file, { maxBytes: 3 })).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_READ_FAILED',
    )

    expect(cancelled).toBe(true)
  } finally {
    globalThis.fetch = originalFetch
    await release(file)
  }
})

test('attachment read failures keep the platform cause and preserve consumer errors', async () => {
  chooseFiles([first])

  const selected = await pick()

  if (selected.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selected.attachments
  const consumerError = new Error('Consumer rejected the chunk')

  try {
    await expect(
      readChunks(file, { maxBytes: 3 }, () => {
        throw consumerError
      }),
    ).rejects.toBe(consumerError)

    const borrowed = borrowAttachmentUri(file)

    originalRevoke(borrowed.uri)
    borrowed.release()

    await expect(readBytes(file, { maxBytes: 3 })).rejects.toMatchObject({
      code: 'E_ONYXIA_FILE_READ_FAILED',
      cause: expect.any(Error),
    })
  } finally {
    await release(file)
  }
})

test('a generated attachment owns a snapshot and releases its temporary URI', async () => {
  Reflect.deleteProperty(globalThis, 'document')
  expect(await createAttachment('draft.txt', new Uint8Array())).toEqual({
    status: 'unsupported',
  })

  const revoked = chooseFiles([])
  const bytes = new TextEncoder().encode('draft')

  await expect(
    createAttachment('draft.txt', bytes, { signal: AbortSignal.abort() }),
  ).rejects.toHaveProperty('code', 'E_ONYXIA_FILE_ABORTED')

  const result = await createAttachment('draft.txt', bytes, {
    mimeType: 'text/plain',
  })

  if (result.status !== 'attached') {
    throw new Error('Expected generated attachment')
  }

  const file = result.attachment

  try {
    bytes.fill(0)
    expect(file).toMatchObject({
      name: 'draft.txt',
      size: 5,
      mimeType: 'text/plain',
    })

    expect(await readText(file, { maxBytes: 5 })).toBe('draft')
  } finally {
    await release(file)
  }

  expect(revoked).toHaveLength(1)
  await expect(readBytes(file, { maxBytes: 5 })).rejects.toHaveProperty(
    'code',
    'E_ONYXIA_FILE_RELEASED',
  )
})

test('streamed temporary attachments do not read the source when storage is unavailable', async () => {
  chooseFiles([])

  let pulls = 0
  const stream = new ReadableStream<Uint8Array>(
    {
      pull() {
        pulls++
      },
    },
    { highWaterMark: 0 },
  )

  expect(
    await createAttachmentFromStream('generated.bin', stream, { maxBytes: 10 }),
  ).toEqual({ status: 'unsupported' })

  expect(stream.locked).toBe(false)
  expect(pulls).toBe(0)
})

test('opening a local file explicitly reports unsupported in browser clients', async () => {
  chooseFiles([])

  expect(await openLocalAttachment('file:///tmp/report.txt')).toEqual({
    status: 'unsupported',
  })
})

test('save cancellation preserves its reason when a destination writer fails to open', async () => {
  for (const streamed of [false, true]) {
    const controller = new AbortController()
    const reason = new Error('The export view closed')
    let sourceCancellation: unknown
    const source = new ReadableStream<Uint8Array>(
      {
        pull(output) {
          output.enqueue(Uint8Array.of(1))
        },
        cancel(cause) {
          sourceCancellation = cause
        },
      },
      { highWaterMark: 0 },
    )

    const options = {
      signal: controller.signal,
      destinationPicker: async () => ({
        async createWritable() {
          controller.abort(reason)
          throw new DOMException('Permission revoked', 'NotAllowedError')
        },
      }),
    }

    const saving = streamed
      ? saveStreamAs('report.txt', source, { ...options, maxBytes: 1 })
      : saveAs('report.txt', Uint8Array.of(1), options)

    await expect(saving).rejects.toMatchObject({
      name: 'AbortError',
      code: 'E_ONYXIA_FILE_ABORTED',
      cause: reason,
    })

    expect(source.locked).toBe(false)
    if (streamed) {
      expect(sourceCancellation).toBe(reason)
    }
  }
})

test('save commit failures retain the destination cause without replacing source failures', async () => {
  const commitError = new Error('Commit failed')
  const sourceError = new Error('Producer failed')
  let aborted = 0
  const destinationPicker: SaveDestinationPicker = async () => ({
    async createWritable() {
      return {
        async write() {},
        async close() {
          throw commitError
        },
        async abort() {
          aborted++
        },
      }
    },
  })

  await expect(
    saveAs('failed.txt', new Uint8Array([1]), { destinationPicker }),
  ).rejects.toMatchObject({
    code: 'E_ONYXIA_FILE_SAVE_FAILED',
    cause: commitError,
  })

  const failedSource = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.error(sourceError)
    },
  })

  await expect(
    saveStreamAs('failed.txt', failedSource, {
      maxBytes: 1,
      destinationPicker,
    }),
  ).rejects.toBe(sourceError)

  expect(aborted).toBe(1)
})

test('batch release waits for active borrows and reports each failed cleanup once', async () => {
  const revoked = chooseFiles([first, second])
  const result = await pick({ multiple: true })

  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [failing, active] = result.attachments
  const failingBorrow = borrowAttachmentUri(failing)
  const activeBorrow = borrowAttachmentUri(active)
  const revoke = URL.revokeObjectURL
  const failed = Promise.withResolvers<void>()
  const cleanupError = new Error('Temporary resource could not be released')
  let settled = false

  failingBorrow.release()
  URL.revokeObjectURL = (uri) => {
    if (uri === failingBorrow.uri) {
      failed.resolve()
      throw cleanupError
    }

    revoke(uri)
  }

  const cleanup = releaseAll([failing, active, failing]).then(
    () => {
      throw new Error('Expected batch cleanup failure')
    },
    (error: unknown) => {
      settled = true
      return error
    },
  )

  try {
    await failed.promise
    await Bun.sleep(0)
    expect(settled).toBe(false)
    expect(revoked).toEqual([])
    activeBorrow.release()

    const error = await cleanup

    expect(error).toBeInstanceOf(AggregateError)
    expect(error).toHaveProperty('errors', [cleanupError])
    expect(revoked).toEqual([activeBorrow.uri])
  } finally {
    activeBorrow.release()
    URL.revokeObjectURL = revoke
    await releaseAll(result.attachments)
  }
})

test('batch release cleans up attachments yielded before the iterator throws', async () => {
  const revoked = chooseFiles([first, second])
  const result = await pick({ multiple: true })

  if (result.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file, remaining] = result.attachments
  const iterationError = new Error('Cannot iterate attachment collection')

  function* files() {
    yield file
    yield file
    throw iterationError
  }

  try {
    await expect(releaseAll(files())).rejects.toMatchObject({
      errors: [iterationError],
    })

    expect(revoked).toHaveLength(1)
    await expect(readText(file, { maxBytes: 3 })).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_RELEASED',
    )

    expect(await readText(remaining, { maxBytes: 4 })).toBe(await second.text())
  } finally {
    await releaseAll(result.attachments)
  }
})

test('extension rules match case-insensitive suffixes across picker and browser intake', async () => {
  const archive = new File(['fixture'], 'Backup.TAR.GZ')
  const disguised = new File(['fixture'], 'Backup.TAR.GZ.exe')
  const rejected = chooseFiles([disguised])
  const limits = { allowedExtensions: ['.tar.gz'] }

  expect(await pick(limits)).toEqual({
    status: 'rejected',
    reason: 'extension-not-allowed',
  })

  expect(rejected).toHaveLength(1)

  expect(
    attachFiles([archive], {
      ...limits,
      allowedMimeTypes: ['application/gzip'],
    }),
  ).toEqual({ status: 'rejected', reason: 'unknown-mime-type' })

  const attached = attachFiles([archive], { allowedExtensions: ['TAR.GZ'] })

  if (attached.status !== 'attached') {
    throw new Error('Expected matching extension')
  }

  await releaseAll(attached.attachments)
  chooseFiles([archive], () => {
    throw Error('Invalid limits opened a picker')
  })

  await expect(pick({ allowedExtensions: ['../gz'] })).rejects.toHaveProperty(
    'code',
    'E_ONYXIA_FILE_INVALID_EXTENSION',
  )
})

test('file exports report both write and discard failures', async () => {
  const writeError = new Error('Could not stage bytes')
  const cleanupError = new Error('Could not discard staged output')
  const destinationPicker: SaveDestinationPicker = async () => ({
    async createWritable() {
      return {
        async write() {
          throw writeError
        },
        async close() {
          throw new Error('A failed write must never commit')
        },
        async abort() {
          throw cleanupError
        },
      }
    },
  })

  const bytes = new Uint8Array([1, 2])
  const source = new Blob([bytes]).stream()

  for (const save of [
    () => saveAs('failed.txt', bytes, { destinationPicker }),
    () =>
      saveStreamAs('failed.txt', source, { maxBytes: 2, destinationPicker }),
  ]) {
    await expect(save()).rejects.toMatchObject({
      name: 'AggregateError',
      errors: [
        { code: 'E_ONYXIA_FILE_SAVE_FAILED', cause: writeError },
        cleanupError,
      ],
    })
  }
})

test('filename suggestions retain ordinary names and replace path syntax', () => {
  expect(suggestFileName('résumé.pdf')).toBe('résumé.pdf')
  expect(suggestFileName('a/b\\c\0.txt')).toBe('a_b_c_.txt')
  expect(['', '.', '..'].map(suggestFileName)).toEqual([
    'attachment',
    'attachment',
    'attachment',
  ])
})

test('browser save filters accept an explicit compound suffix', async () => {
  chooseFiles([])

  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    'showSaveFilePicker',
  )

  const options: unknown[] = []

  Object.defineProperty(globalThis, 'showSaveFilePicker', {
    configurable: true,
    value: async (value: unknown) => {
      options.push(value)
      throw new DOMException('Dismissed', 'AbortError')
    },
  })

  try {
    const bytes = Uint8Array.of(1)
    const name = 'backup.tar.gz'
    const mimeType = 'application/gzip'

    expect(await saveAs(name, bytes, { mimeType, extension: '.tar.gz' })).toBe(
      'cancelled',
    )

    expect(await saveAs(name, bytes, { mimeType, extension: '.tar.' })).toBe(
      'cancelled',
    )

    expect(options).toEqual([
      { suggestedName: name, types: [{ accept: { [mimeType]: ['.tar.gz'] } }] },
      { suggestedName: name, types: undefined },
    ])
  } finally {
    if (original) {
      Object.defineProperty(globalThis, 'showSaveFilePicker', original)
    } else {
      Reflect.deleteProperty(globalThis, 'showSaveFilePicker')
    }
  }
})

test('browser save cancellation holds the picker slot and discards a late destination', async () => {
  chooseFiles([])

  const select =
    Promise.withResolvers<Awaited<ReturnType<SaveDestinationPicker>>>()

  const picker = spyOn({ select: () => select.promise }, 'select')
  const original = Object.getOwnPropertyDescriptor(
    globalThis,
    'showSaveFilePicker',
  )

  const controller = new AbortController()
  const reason = new Error('The export view closed')
  const bytes = Uint8Array.of(1)
  let opened = false

  Object.defineProperty(globalThis, 'showSaveFilePicker', {
    configurable: true,
    value: picker,
  })

  const pending = saveAs('report.txt', bytes, { signal: controller.signal })

  void pending.catch(() => {})

  try {
    controller.abort(reason)
    await expect(saveAs('other.txt', bytes)).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_BUSY',
    )

    expect(picker).toHaveBeenCalledTimes(1)
    select.resolve({
      async createWritable() {
        opened = true
        throw new Error('A cancelled save must never open the destination')
      },
    })

    await expect(pending).rejects.toMatchObject({
      name: 'AbortError',
      code: 'E_ONYXIA_FILE_ABORTED',
      cause: reason,
    })

    expect(opened).toBe(false)
  } finally {
    select.resolve('cancelled')
    await pending.catch(() => {})
    if (original) {
      Object.defineProperty(globalThis, 'showSaveFilePicker', original)
    } else {
      Reflect.deleteProperty(globalThis, 'showSaveFilePicker')
    }
  }
})

test('save picker failures retain their cause and caller abort takes precedence over dismissal', async () => {
  const bytes = new Uint8Array([1])
  const denied = new DOMException('Save picker is blocked', 'SecurityError')

  await expect(
    saveAs('report.txt', bytes, {
      destinationPicker: async () => {
        throw denied
      },
    }),
  ).rejects.toMatchObject({ code: 'E_ONYXIA_FILE_SAVE_FAILED', cause: denied })

  const controller = new AbortController()
  const timeout = new DOMException('Save timed out', 'TimeoutError')

  await expect(
    saveAs('report.txt', bytes, {
      signal: controller.signal,
      destinationPicker: async () => {
        controller.abort(timeout)
        return 'cancelled'
      },
    }),
  ).rejects.toMatchObject({
    name: 'AbortError',
    code: 'E_ONYXIA_FILE_ABORTED',
    cause: timeout,
  })
})

test('picker failures retain their cause and a dismissed picker can be reopened', async () => {
  const blocked = new DOMException('Picker blocked', 'SecurityError')

  chooseFiles([], () => {
    throw blocked
  })

  await expect(pick()).rejects.toMatchObject({
    code: 'E_ONYXIA_FILE_PICK_FAILED',
    cause: blocked,
  })

  chooseFiles([], () => {
    throw new DOMException('Picker dismissed', 'AbortError')
  })

  expect(await pick()).toEqual({ status: 'cancelled' })

  chooseFiles([first])

  const result = await pick()

  if (result.status !== 'picked') {
    throw new Error('Expected a new selection')
  }

  await releaseAll(result.attachments)
})

test('a borrowed attachment can finish reading after its owner releases the original', async () => {
  const revoked = chooseFiles([first, second])
  const result = await pick({ multiple: true })

  if (result.status !== 'picked') {
    throw new Error('Expected attachments')
  }

  const [original, independent] = result.attachments
  const borrowed = borrowAttachment(original)
  const releasing = release(original)

  try {
    await expect(readText(original, { maxBytes: 3 })).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_RELEASED',
    )

    expect(() => borrowAttachment(original)).toThrow()
    expect(await readText(borrowed, { maxBytes: 3 })).toBe('abc')
    expect(revoked).toHaveLength(0)
  } finally {
    await release(borrowed)
    await releasing
  }

  try {
    expect(revoked).toHaveLength(1)
    expect(await readText(independent, { maxBytes: 4 })).toBe('defg')
  } finally {
    await release(independent)
  }

  expect(revoked).toHaveLength(2)
})

test('attachment export keeps its source alive while the destination picker is pending', async () => {
  const revoked = chooseFiles([first])
  const selection = await pick()

  if (selection.status !== 'picked') {
    throw new Error('Expected an attachment')
  }

  const [file] = selection.attachments
  const selectedDestination = Promise.withResolvers<void>()
  const written: number[] = []

  const saving = saveAttachmentAs(file, {
    maxBytes: 3,
    mimeType: 'application/octet-stream',
    async destinationPicker({ mimeType }) {
      expect(mimeType).toBe('application/octet-stream')
      await selectedDestination.promise

      return {
        async createWritable() {
          return {
            async write(bytes) {
              written.push(...bytes)
            },
            async close() {},
            async abort() {},
          }
        },
      }
    },
  })

  const releasing = release(file)

  try {
    expect(revoked).toHaveLength(0)
    selectedDestination.resolve()
    expect(await saving).toBe('saved')
    expect(written).toEqual([97, 98, 99])
  } finally {
    selectedDestination.resolve()
    await releasing
  }

  expect(revoked).toHaveLength(1)
})

test('cancelling a streamed save releases its branch while the sibling remains readable', async () => {
  const bytes = new Uint8Array([7])
  const source = new ReadableStream<Uint8Array>({
    start(output) {
      output.enqueue(bytes)
    },
  })

  const [savingBranch, sibling] = source.tee()
  const controller = new AbortController()
  let discarded = false
  const write = saveStreamAs('branch.txt', savingBranch, {
    maxBytes: 1,
    signal: controller.signal,
    onProgress: () => controller.abort(),
    destinationPicker: async () => ({
      async createWritable() {
        return {
          async write() {},
          async close() {
            throw new Error('Aborted save attempted to commit')
          },
          async abort() {
            discarded = true
          },
        }
      },
    }),
  })

  const failure = write.catch((error: unknown) => error)
  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    const result = await Promise.race([
      failure,
      new Promise((resolve) => {
        timer = setTimeout(() => resolve('Waiting for the sibling'), 500)
      }),
    ])

    expect(result).toMatchObject({ code: 'E_ONYXIA_FILE_ABORTED' })
    expect(discarded).toBe(true)
    expect(savingBranch.locked).toBe(false)

    const reader = sibling.getReader()

    try {
      expect(await reader.read()).toEqual({ done: false, value: bytes })
    } finally {
      reader.releaseLock()
    }
  } finally {
    clearTimeout(timer)
    await sibling.cancel()
    await failure
  }
})

test('reading a prefix stops at the bound even when the attachment is larger', async () => {
  chooseFiles([first])

  const selection = await pick()

  if (selection.status !== 'picked') {
    throw new Error('Expected selection')
  }

  const [file] = selection.attachments
  const originalFetch = globalThis.fetch
  let pulls = 0
  let cancelled = false
  const requestedRanges: Array<string | null> = []

  try {
    expect(await readPrefix(file, { maxBytes: 8 })).toEqual(
      new Uint8Array([97, 98, 99]),
    )

    await expect(readBytes(file, { maxBytes: 2 })).rejects.toHaveProperty(
      'code',
      'E_ONYXIA_FILE_TOO_LARGE',
    )

    globalThis.fetch = Object.assign(
      async (_uri: string, init?: RequestInit) => {
        requestedRanges.push(new Headers(init?.headers).get('range'))

        return new Response(
          new ReadableStream<Uint8Array>(
            {
              pull(controller) {
                pulls++
                controller.enqueue(new Uint8Array([97, 98, 99]))
              },
              cancel() {
                cancelled = true
              },
            },
            { highWaterMark: 0 },
          ),
        )
      },
      originalFetch,
    )

    expect(await readPrefix(file, { maxBytes: 0 })).toEqual(new Uint8Array())
    expect(pulls).toBe(0)
    expect(await readPrefix(file, { maxBytes: 2 })).toEqual(
      new Uint8Array([97, 98]),
    )

    expect(pulls).toBe(1)
    expect(cancelled).toBe(true)
    expect(requestedRanges).toEqual(['bytes=0-1'])
  } finally {
    globalThis.fetch = originalFetch
    await release(file)
  }
})
