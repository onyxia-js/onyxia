import { One } from 'one'
import {
  checkSaveAbort,
  fileAbortError,
  fileError,
  hasFileErrorCode,
  isAbortError,
} from 'onyxia/files/file-error.js'

import { deleteLinuxFile, hasLinuxFiles, linuxFile } from 'onyxia/files/linux-file.js'
import {
  mimePattern,
  rejectSelection,
  resolvePickerLimits,
  resolveSelectionLimits,
  validateByteLimit,
} from 'onyxia/files/selection-limits.js'

import type { StoredBackend, StoredTarget } from 'onyxia/files/stored-backend.js'
import { matchesStoredLocation, storedFileId } from 'onyxia/files/stored-location.js'
import {
  exclusiveStoredFiles,
  lockStoredFile,
  type ReleaseStoredLock,
} from 'onyxia/files/stored-lock.js'

/** Stable codes for errors raised by the files API itself. */
export type FileErrorCode =
  | 'E_ONYXIA_FILE_ABORTED'
  | 'E_ONYXIA_FILE_BUSY'
  | 'E_ONYXIA_FILE_INVALID_ATTACHMENT'
  | 'E_ONYXIA_FILE_INVALID_EXTENSION'
  | 'E_ONYXIA_FILE_INVALID_LIMIT'
  | 'E_ONYXIA_FILE_INVALID_LOCAL_URI'
  | 'E_ONYXIA_FILE_INVALID_MIME_TYPE'
  | 'E_ONYXIA_FILE_INVALID_NAME'
  | 'E_ONYXIA_FILE_INVALID_STORED_URI'
  | 'E_ONYXIA_FILE_PICK_FAILED'
  | 'E_ONYXIA_FILE_READ_FAILED'
  | 'E_ONYXIA_FILE_RELEASED'
  | 'E_ONYXIA_FILE_SAVE_FAILED'
  | 'E_ONYXIA_FILE_STORE_FAILED'
  | 'E_ONYXIA_FILE_TOO_LARGE'

/** An error raised by Onyxia, with a code suitable for app-level handling. */
export interface FileError extends Error {
  /** Machine-readable reason for the failure. */
  readonly code: FileErrorCode
}

/** Identify an error with an Onyxia files code. Platform errors can have their own codes. */
export function isFileError(error: unknown): error is FileError {
  return (
    error instanceof Error &&
    'code' in error &&
    typeof error.code === 'string' &&
    hasFileErrorCode(error.code)
  )
}

const attachmentBrand: unique symbol = Symbol('attachment')

/** Metadata reported by One when picking a photo or video. */
export interface AttachmentMedia {
  /** Whether the picker identified a photo or video. */
  readonly kind: 'image' | 'video'
  /** Displayed width in pixels, when known. */
  readonly width?: number
  /** Displayed height in pixels, when known. */
  readonly height?: number
  /** Video duration in milliseconds, when known. */
  readonly durationMs?: number
}

/**
 * An owned, temporary attachment. Release it when its last consumer finishes.
 *
 * @featured
 */
export interface Attachment {
  /** Internal identity marker. */
  readonly [attachmentBrand]: true
  /** Display name supplied by the picker. */
  readonly name: string
  /** MIME type, when reported by the picker. */
  readonly mimeType?: string
  /** Byte size, when the provider reports a nonnegative safe integer. */
  readonly size?: number
  /** Dimensions and duration, when supplied by a media picker. */
  readonly media?: AttachmentMedia
}

/** Limits applied to a selection before the caller receives attachments. */
export interface SelectionLimits {
  /** Maximum files in one selection. Must be a positive safe integer. */
  maxFiles?: number
  /** Maximum reported bytes per file. Requires size metadata for each file. */
  maxFileBytes?: number
  /** Maximum combined reported bytes. Requires size metadata for each file. */
  maxTotalBytes?: number
  /**
   * Permitted reported MIME types, including patterns such as image/*.
   * A restricted allowlist rejects missing MIME metadata. This checks metadata only.
   */
  allowedMimeTypes?: readonly string[]
  /** Permitted filename extensions, such as '.pdf' or 'tar.gz'. Comparison ignores case. */
  allowedExtensions?: readonly string[]
}

/** Picker filters and limits applied before ownership transfers to the caller. */
export interface PickOptions extends SelectionLimits {
  /** MIME types to offer, including wildcards. */
  type?: string | string[]
  /** Whether to allow multiple selections. Defaults to false. */
  multiple?: boolean
  /** Discard any selection returned after abort. An open system picker stays open until dismissed. */
  signal?: AbortSignal
}

/** Why a selection failed the requested limits. */
export type PickRejection =
  | 'too-many-files'
  | 'file-too-large'
  | 'total-too-large'
  | 'unknown-size'
  | 'mime-type-not-allowed'
  | 'unknown-mime-type'
  | 'extension-not-allowed'

/** A selection with caller-owned attachments, a rejected selection, a dismissal, or an unavailable capability. */
export type PickResult =
  | { status: 'picked'; attachments: readonly Attachment[] }
  | { status: 'rejected'; reason: PickRejection }
  | { status: 'cancelled' | 'unsupported' }

/** Bytes delivered to the reader or copy destination so far. */
export interface ReadProgress {
  /** Cumulative bytes delivered, within the requested bound. */
  readonly bytesRead: number
  /** Size metadata from the attachment, when known. The actual byte count may differ. */
  readonly reportedSize?: number
}

/** Limits, cancellation, and progress for a single read. */
export interface ReadOptions {
  /** Required non-negative safe integer limiting bytes returned by the read. */
  maxBytes: number
  /** Cancels the read with an AbortError. Native reads observe it between chunks. */
  signal?: AbortSignal
  /** Called after each successfully delivered chunk. An exception stops the operation. */
  onProgress?(progress: ReadProgress): void
}

type AttachmentBackend = 'web' | 'native' | 'linux'

type Resource = {
  uri: string
  backend: AttachmentBackend
  dispose(): void | Promise<void>
  uses: Set<Promise<void>>
  released: boolean
  cleanup?: Promise<void>
}

const resources = new WeakMap<Attachment, Resource>()
let picking = false

function usesSharedNativeFileDialogs() {
  return One.platform === 'ios' || One.platform === 'macos'
}

/**
 * Pick attachments in a client event. Platform picker failures reject with E_ONYXIA_FILE_PICK_FAILED.
 *
 * @featured
 */
export async function pick({
  type,
  multiple,
  signal,
  ...selectionLimits
}: PickOptions = {}): Promise<PickResult> {
  return runPicker(
    pickerBackend(),
    { ...selectionLimits, multiple },
    signal,
    async () => {
      const result = await One.DocumentPicker.getDocument({ type, multiple })

      return result.canceled ? null : result.assets
    },
  )
}

/** Media offered by a photo library or camera picker. */
export type AttachmentMediaType = 'images' | 'videos'

/** Options for picking media attachments with One. */
export interface PickMediaOptions extends SelectionLimits {
  /** Choose from a library or launch the camera. Defaults to library. */
  source?: 'library' | 'camera'
  /** Media types to offer. Defaults to images. */
  mediaTypes?: AttachmentMediaType | AttachmentMediaType[]
  /** Allow multiple library selections. The camera captures one item. */
  multiple?: boolean
  /** Optional photo quality from zero to one, as supported by the platform. */
  quality?: number
  /** Discard any selection returned after abort, then release its temporary files. */
  signal?: AbortSignal
}

/**
 * Pick photos or videos as owned attachments. Camera permissions and usage
 * descriptions follow One.ImagePicker's platform requirements.
 *
 * @featured
 */
export async function pickMedia({
  source = 'library',
  mediaTypes,
  multiple,
  quality,
  signal,
  ...selectionLimits
}: PickMediaOptions = {}): Promise<PickResult> {
  const camera = source === 'camera'

  if (
    camera &&
    One.platform === 'macos' &&
    (mediaTypes === 'videos' ||
      (Array.isArray(mediaTypes) && !mediaTypes.includes('images')))
  ) {
    return { status: 'unsupported' }
  }

  return runPicker(
    mediaPickerBackend(camera),
    { ...selectionLimits, multiple: multiple && !camera },
    signal,
    async () => {
      const options = {
        mediaTypes,
        quality,
        selectionLimit: multiple && !camera ? 0 : 1,
      }

      const result = camera
        ? await One.ImagePicker.launchCamera(options)
        : await One.ImagePicker.launchLibrary(options)

      return result.canceled
        ? null
        : result.assets.map((asset) => ({
            uri: asset.uri,
            name:
              asset.fileName || (asset.type === 'video' ? 'Video' : 'Photo'),
            mimeType: asset.mimeType,
            size: asset.fileSize,
            media: describeMedia(asset),
          }))
    },
  )
}

function describeMedia({
  type,
  mimeType,
  width,
  height,
  duration,
}: {
  type?: AttachmentMedia['kind']
  mimeType?: string
  width: number
  height: number
  duration?: number
}): AttachmentMedia | undefined {
  const family = mimeType?.split('/', 1)[0]
  const kind =
    type ?? (family === 'image' || family === 'video' ? family : undefined)

  if (!kind) {
    return
  }

  return {
    kind,
    ...(Number.isSafeInteger(width) && width > 0 ? { width } : undefined),
    ...(Number.isSafeInteger(height) && height > 0 ? { height } : undefined),
    ...(kind === 'video' &&
    duration !== undefined &&
    Number.isFinite(duration) &&
    duration >= 0
      ? { durationMs: duration }
      : undefined),
  }
}

type PickedAsset = Pick<Attachment, 'name' | 'mimeType' | 'size' | 'media'> & {
  uri: string
}

async function runPicker(
  backend: AttachmentBackend | undefined,
  selectionLimits: SelectionLimits & { multiple?: boolean },
  signal: AbortSignal | undefined,
  open: () => Promise<readonly PickedAsset[] | null>,
): Promise<PickResult> {
  if (!backend) {
    return { status: 'unsupported' }
  }

  if (signal?.aborted) {
    return { status: 'cancelled' }
  }

  const limits = resolvePickerLimits(selectionLimits)

  if (picking || (usesSharedNativeFileDialogs() && saving)) {
    throw fileError(
      'E_ONYXIA_FILE_BUSY',
      picking
        ? 'An attachment picker is already open'
        : 'A save dialog is already active',
    )
  }

  picking = true
  try {
    const assets = await open().catch((error: unknown) => {
      if (signal?.aborted || isAbortError(error)) {
        return null
      }

      if (isFileError(error)) {
        throw error
      }

      throw fileError(
        'E_ONYXIA_FILE_PICK_FAILED',
        'Could not choose an attachment',
        {
          cause: error,
        },
      )
    })

    if (!assets?.length) {
      return { status: 'cancelled' }
    }

    const seen = new Set<string>()
    const attachments: Attachment[] = []

    for (const asset of assets) {
      if (!seen.has(asset.uri)) {
        seen.add(asset.uri)
        attachments.push(ownAttachment(asset, asset.uri, backend))
      }
    }

    const reason = signal?.aborted
      ? undefined
      : rejectSelection(attachments, limits)

    if (!reason && !signal?.aborted) {
      return { status: 'picked', attachments }
    }

    await releaseAll(attachments)

    return reason && !signal?.aborted
      ? { status: 'rejected', reason }
      : { status: 'cancelled' }
  } finally {
    picking = false
  }
}

/**
 * A browser file such as an entry from a file input or DataTransfer.
 * Generated blobs can be given a name with the browser's File constructor.
 * @platform web
 */
export type BrowserFile = Blob & { readonly name: string }

/**
 * File and directory metadata available during a browser drop event.
 * @platform web
 */
export interface BrowserFileDrop {
  /** Files exposed by the browser's drag data. */
  files: Iterable<BrowserFile>
  /** Optional directory-entry metadata for the dropped items. */
  items?: ArrayLike<{
    /** Return the item's entry when the browser exposes it. */
    webkitGetAsEntry?(): { isDirectory: boolean } | null
  }>
}

/**
 * Own the files in a browser drop. Reject the entire drop if it includes a
 * reported directory. Call during the drop event and release successful attachments.
 * @platform web
 */
export function attachDroppedFiles(
  drop: BrowserFileDrop,
  selectionLimits: SelectionLimits = {},
): AttachResult | { status: 'rejected'; reason: 'directory-not-allowed' } {
  if (!canAttachBrowserFiles()) {
    return { status: 'unsupported' }
  }

  const hasDirectory = Array.from(drop.items ?? []).some(
    (item) => item.webkitGetAsEntry?.()?.isDirectory,
  )

  if (hasDirectory) {
    return { status: 'rejected', reason: 'directory-not-allowed' }
  }

  return attachFiles(drop.files, selectionLimits)
}

/** Whether browser files became owned attachments, did not meet limits, or require a browser client. */
export type AttachResult =
  | { status: 'attached'; attachments: readonly Attachment[] }
  | { status: 'rejected'; reason: PickRejection }
  | { status: 'unsupported' }

/**
 * Own temporary references to browser files from an input or drop event.
 * Release every returned attachment. The original files remain usable by their owner.
 * @platform web
 */
export function attachFiles(
  files: Iterable<BrowserFile>,
  selectionLimits: SelectionLimits = {},
): AttachResult {
  if (!canAttachBrowserFiles()) {
    return { status: 'unsupported' }
  }

  const limits = resolveSelectionLimits(selectionLimits)
  const entries: (Pick<Attachment, 'name' | 'mimeType' | 'size'> & {
    file: BrowserFile
  })[] = []

  for (const file of files) {
    if (entries.length === limits.maxFiles) {
      return { status: 'rejected', reason: 'too-many-files' }
    }

    entries.push({
      file,
      name: file.name,
      mimeType: file.type || undefined,
      size: file.size,
    })
  }

  const reason = rejectSelection(entries, limits)

  if (reason) {
    return { status: 'rejected', reason }
  }

  const urls: string[] = []

  try {
    const attachments = entries.map(({ file, ...metadata }) => {
      const uri = URL.createObjectURL(file)

      urls.push(uri)
      return ownAttachment(metadata, uri, 'web')
    })

    return { status: 'attached', attachments }
  } catch (error) {
    const cleanupErrors: unknown[] = []

    for (const uri of urls) {
      try {
        URL.revokeObjectURL(uri)
      } catch (cleanupError) {
        cleanupErrors.push(cleanupError)
      }
    }

    if (cleanupErrors.length > 0) {
      throw new AggregateError(
        [error, ...cleanupErrors],
        'Could not attach browser files and release their temporary URLs',
      )
    }

    throw error
  }
}

/** Metadata and cancellation for a generated attachment. */
export interface CreateAttachmentOptions extends StoreFileOptions {
  /** Abort creation and clean up any incomplete temporary file. */
  signal?: AbortSignal
}

/** Whether generated bytes became an owned temporary attachment. */
export type CreateAttachmentResult =
  | { status: 'attached'; attachment: Attachment }
  | { status: 'unsupported' }

/** Create an owned temporary attachment from bytes. Release it after its last consumer finishes. */
export async function createAttachment(
  name: string,
  bytes: Uint8Array,
  { mimeType, media, signal }: CreateAttachmentOptions = {},
): Promise<CreateAttachmentResult> {
  const backend = generatedAttachmentBackend()

  if (!backend) {
    return { status: 'unsupported' }
  }

  assertFileName(name)
  checkAbort(signal, 'Attachment creation aborted')

  const snapshot = new Uint8Array(bytes)
  const metadata = {
    name,
    mimeType,
    size: snapshot.byteLength,
    media: media ? { ...media } : undefined,
  }

  if (backend === 'web') {
    const blob = new Blob([snapshot], { type: mimeType })
    const uri = URL.createObjectURL(blob)

    return {
      status: 'attached',
      attachment: ownAttachment(metadata, uri, 'web'),
    }
  }

  const temporary = await creationStep(
    createNativeTemporaryAttachment(name),
    signal,
  )

  return disposeOnFailure<CreateAttachmentResult>(
    temporary.dispose,
    async () => {
      checkAbort(signal, 'Attachment creation aborted')
      await creationStep(temporary.write(snapshot), signal)
      checkAbort(signal, 'Attachment creation aborted')
      return {
        status: 'attached',
        attachment: ownAttachment(
          metadata,
          temporary.uri,
          temporary.backend,
          temporary.dispose,
        ),
      }
    },
  )
}

/** Byte limit, progress, cancellation, and metadata for a streamed attachment. */
export interface CreateStreamAttachmentOptions
  extends ReadOptions,
    StoreFileOptions {}

/**
 * Create an owned temporary attachment from a byte stream. Release it after its last consumer.
 * Browsers require writable origin-private storage for the temporary bytes.
 */
export async function createAttachmentFromStream(
  name: string,
  source: ReadableStream<Uint8Array>,
  options: CreateStreamAttachmentOptions,
): Promise<CreateAttachmentResult> {
  const backend = generatedAttachmentBackend(true)

  if (!backend) {
    return { status: 'unsupported' }
  }

  assertFileName(name)

  const { mimeType, media, signal, maxBytes, onProgress } = options
  const read = { signal, maxBytes, onProgress }

  validateStreamInput(source, read)

  const metadata = { name, mimeType, media: media ? { ...media } : undefined }

  if (backend === 'web') {
    const storage = browserStorage()

    if (!storage) {
      return { status: 'unsupported' }
    }

    const temporary = await creationStep(
      createBrowserTemporaryAttachment(storage, mimeType),
      signal,
    )

    return disposeOnFailure<CreateAttachmentResult>(
      temporary.dispose,
      async () => {
        const size = await writeStream(source, read, temporary.createWritable)

        checkAbort(signal, 'Attachment creation aborted')

        const uri = await creationStep(temporary.createUri(), signal)

        checkAbort(signal, 'Attachment creation aborted')
        return {
          status: 'attached',
          attachment: ownAttachment(
            { ...metadata, size },
            uri,
            'web',
            temporary.dispose,
          ),
        }
      },
    )
  }

  const temporary = await creationStep(
    createNativeTemporaryAttachment(name),
    signal,
  )

  return disposeOnFailure<CreateAttachmentResult>(
    temporary.dispose,
    async () => {
      const size = await writeStream(source, read, temporary.createWritable)

      checkAbort(signal, 'Attachment creation aborted')
      return {
        status: 'attached',
        attachment: ownAttachment(
          { ...metadata, size },
          temporary.uri,
          temporary.backend,
          temporary.dispose,
        ),
      }
    },
  )
}

async function creationStep<T>(
  pending: Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  try {
    return await pending
  } catch (error) {
    checkAbort(signal, 'Attachment creation aborted')
    throw error
  }
}

async function createNativeTemporaryAttachment(name: string) {
  if (process.env.ONE_PLATFORM === 'linux') {
    const { createLinuxTemporaryFile } = await import(
      'onyxia/files/linux-temporary-file.js'
    )

    const { file, dispose } = await createLinuxTemporaryFile(name)

    return { ...file, dispose, backend: 'linux' as const }
  }

  const { createTemporaryFile } = await import('onyxia/files/staged-file.js')
  const { file, dispose } = await createTemporaryFile(name, 'attachment')

  return {
    uri: file.uri,
    write: (bytes: Uint8Array) => file.write(bytes),
    createWritable: () => openNativeOutput(file),
    dispose,
    backend: 'native' as const,
  }
}

async function createBrowserTemporaryAttachment(
  storage: BrowserStorage,
  mimeType?: string,
) {
  const root = await storage.getDirectory()
  const directory = await root.getDirectoryHandle(
    'onyxia-temporary-attachments',
    { create: true },
  )

  const id = crypto.randomUUID()
  const file = await directory.getFileHandle(id, { create: true })
  let uri: string | undefined
  let removed = false

  return {
    createWritable: () => file.createWritable(),
    async createUri() {
      const blob = await file.getFile()

      uri = URL.createObjectURL(blob.slice(0, blob.size, mimeType))
      return uri
    },
    async dispose() {
      const errors: unknown[] = []

      if (uri) {
        try {
          URL.revokeObjectURL(uri)
          uri = undefined
        } catch (error) {
          errors.push(error)
        }
      }

      if (!removed) {
        try {
          await directory.removeEntry(id)
          removed = true
        } catch (error) {
          if (error instanceof Error && error.name === 'NotFoundError') {
            removed = true
          } else {
            errors.push(error)
          }
        }
      }

      if (errors.length > 1) {
        throw new AggregateError(
          errors,
          'Could not release the browser attachment',
        )
      }

      if (errors.length === 1) {
        throw errors[0]
      }
    },
  }
}

async function disposeOnFailure<T>(
  dispose: () => Promise<void>,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work()
  } catch (error) {
    try {
      await dispose()
    } catch (cleanup) {
      throw new AggregateError(
        [error, cleanup],
        'Could not create or clean up the attachment',
      )
    }

    throw error
  }
}

function ownAttachment(
  { name, mimeType, size, media }: Omit<Attachment, typeof attachmentBrand>,
  uri: string,
  backend: AttachmentBackend,
  dispose = () => disposeTemporaryFile(uri, backend),
): Attachment {
  const attachment = Object.freeze({
    [attachmentBrand]: true as const,
    name,
    mimeType,
    size:
      size !== undefined && Number.isSafeInteger(size) && size >= 0
        ? size
        : undefined,
    ...(media ? { media: Object.freeze({ ...media }) } : undefined),
  })

  resources.set(attachment, {
    uri,
    backend,
    dispose,
    uses: new Set(),
    released: false,
  })

  return attachment
}

function checkAbort(signal?: AbortSignal, message = 'Attachment read aborted') {
  if (signal?.aborted) {
    throw fileAbortError(signal, message)
  }
}

type ChunkConsumer = (bytes: Uint8Array) => void | Promise<void>

async function consumeChunks(
  next: (remaining: number) => Promise<Uint8Array | undefined>,
  { maxBytes, signal }: ReadOptions,
  consume: ChunkConsumer,
  prefix: boolean,
) {
  let remaining = maxBytes

  while (!prefix || remaining > 0) {
    checkAbort(signal)

    const bytes = await next(remaining)

    checkAbort(signal)
    if (!bytes) {
      return
    }

    if (!prefix && bytes.length > remaining) {
      throw fileError('E_ONYXIA_FILE_TOO_LARGE', 'Attachment exceeds maxBytes')
    }

    if (bytes.length > 0) {
      const chunk =
        bytes.length > remaining ? bytes.subarray(0, remaining) : bytes

      remaining -= chunk.length
      await consume(chunk)
    }
  }

  checkAbort(signal)
}

async function fetchAttachment(
  uri: string,
  { signal, maxBytes }: ReadOptions,
  start?: number,
) {
  if (start !== undefined && uri.startsWith('blob:')) {
    const response = await fetch(uri, {
      signal,
      headers: { Range: `bytes=${start}-${start + (maxBytes - 1)}` },
    }).catch(() => undefined)

    if (response?.status === 206) {
      const firstByte = /^bytes (\d+)-\d+\/(?:\d+|\*)$/i.exec(
        response.headers.get('Content-Range') ?? '',
      )?.[1]

      if (firstByte !== undefined && Number(firstByte) === start) {
        return { response, skip: 0 }
      }
    } else if (response?.ok) {
      return { response, skip: start }
    }

    // Empty blobs and implementations without range support can reject the range request.
    void response?.body?.cancel().catch(() => {})
    checkAbort(signal)

    if (response?.status === 416) {
      const length = /^bytes \*\/(\d+)$/i.exec(
        response.headers.get('Content-Range') ?? '',
      )?.[1]

      if (isPastBlobEnd(start, length)) {
        return
      }
    }
  }

  const response = await fetch(uri, { signal })

  if (start !== undefined && response.status === 206) {
    void response.body?.cancel().catch(() => {})
    throw fileError(
      'E_ONYXIA_FILE_READ_FAILED',
      'Unexpected partial attachment response',
    )
  }

  return { response, skip: start ?? 0 }
}

function isPastBlobEnd(start: number, length: string | null | undefined) {
  return length != null && /^\d+$/.test(length) && start >= Number(length)
}

async function readResource(
  resource: Resource,
  options: ReadOptions,
  consume: ChunkConsumer,
  start?: number,
) {
  const partial = start !== undefined
  let consumerFailed = false
  const deliver: ChunkConsumer = async (bytes) => {
    try {
      await consume(bytes)
    } catch (error) {
      consumerFailed = true
      throw error
    }
  }

  try {
    if (resource.backend === 'web') {
      const selected = await fetchAttachment(resource.uri, options, start)

      if (!selected) {
        checkAbort(options.signal)
        return
      }

      const { response, skip } = selected

      if (
        response.ok &&
        response.status === 200 &&
        skip > 0 &&
        resource.uri.startsWith('blob:') &&
        isPastBlobEnd(skip, response.headers.get('Content-Length'))
      ) {
        void response.body?.cancel().catch(() => {})
        checkAbort(options.signal)
        return
      }

      if (!response.ok || !response.body) {
        void response.body?.cancel().catch(() => {})
        throw fileError('E_ONYXIA_FILE_READ_FAILED', 'Cannot read attachment')
      }

      return await consumeStream(response.body, options, deliver, partial, skip)
    }

    if (resource.backend === 'linux') {
      const file = linuxFile(resource.uri)
      const stream =
        start !== undefined
          ? file.slice(start, start + options.maxBytes).stream()
          : file.stream()

      return await consumeStream(stream, options, deliver, partial)
    }

    const handle = new One.FileSystem.File(resource.uri).open(
      One.FileSystem.FileMode.ReadOnly,
    )

    try {
      if (start) {
        handle.offset = start
      }

      await consumeChunks(
        async (remaining) => {
          const bytes = await handle.readBytes(
            Math.min(64 * 1024, partial ? remaining : remaining + 1),
          )

          return bytes.length === 0 ? undefined : bytes
        },
        options,
        deliver,
        partial,
      )
    } catch (error) {
      try {
        handle.close()
      } catch {
        // Preserve the failure that interrupted the read.
      }

      throw error
    }

    handle.close()
  } catch (error) {
    checkAbort(options.signal)
    if (consumerFailed || isFileError(error)) {
      throw error
    }

    throw fileError('E_ONYXIA_FILE_READ_FAILED', 'Cannot read attachment', {
      cause: error,
    })
  }
}

async function consumeStream(
  stream: ReadableStream<Uint8Array>,
  options: ReadOptions,
  consume: ChunkConsumer,
  prefix = false,
  skip = 0,
) {
  const reader = stream.getReader()
  const { signal } = options
  let cancelled = false
  const cancel = (reason?: unknown) => {
    if (cancelled) {
      return
    }

    cancelled = true
    // A tee branch closes locally but can wait for its sibling before cancelling upstream.
    void reader.cancel(reason).catch(() => {})
  }

  const abort = () => cancel(signal?.reason)

  signal?.addEventListener('abort', abort, { once: true })
  try {
    await consumeChunks(
      async () => {
        while (skip > 0) {
          checkAbort(signal)

          const bytes = (await reader.read()).value

          if (!bytes) {
            return
          }

          if (bytes.length > skip) {
            const remaining = bytes.subarray(skip)

            skip = 0
            return remaining
          }

          skip -= bytes.length
        }

        return (await reader.read()).value
      },
      options,
      consume,
      prefix,
    )
  } catch (error) {
    cancel(signal?.aborted ? signal.reason : error)
    throw error
  } finally {
    signal?.removeEventListener('abort', abort)
    cancel()
    reader.releaseLock()
  }
}

/**
 * Deliver bounded chunks in order, awaiting the consumer before reading more.
 * Earlier chunks may have reached the consumer if a later read exceeds the bound or fails.
 * Release the attachment after this promise settles. A consumer must finish before release can complete.
 */
export async function readChunks(
  attachment: Attachment,
  options: ReadOptions,
  consume: (bytes: Uint8Array) => void | Promise<void>,
): Promise<void> {
  return readBoundedChunks(attachment, options, consume)
}

async function readBoundedChunks(
  attachment: Attachment,
  { maxBytes, signal, onProgress }: ReadOptions,
  consume: ChunkConsumer,
  start?: number,
) {
  const resource = activeResource(attachment)
  const options = { maxBytes, signal, onProgress }

  if (start !== undefined) {
    validateReadOptions(options)
    validateByteLimit(start, 'start')
    validateByteLimit(start + maxBytes, 'range end')

    if (options.maxBytes === 0) {
      return
    }
  } else {
    validateRead(attachment, options)
  }

  const borrow = borrowResource(resource)

  try {
    return await readResource(
      resource,
      options,
      withReadProgress(consume, options, attachment.size),
      start,
    )
  } finally {
    borrow.release()
  }
}

/**
 * Open a bounded byte stream for a stream consumer. Reading starts on the first pull.
 * Finish or cancel the stream before releasing the attachment.
 */
export function openAttachmentStream(
  attachment: Attachment,
  { signal, maxBytes, onProgress }: ReadOptions,
): ReadableStream<Uint8Array> {
  activeResource(attachment)
  validateRead(attachment, { maxBytes, onProgress, signal })

  const transfer = new TransformStream<Uint8Array, Uint8Array>()
  const reader = transfer.readable.getReader()
  const writer = transfer.writable.getWriter()
  const controller = new AbortController()
  let pumping: Promise<void> | undefined

  async function stop(reason?: unknown) {
    controller.abort(reason)
    await reader.cancel(reason).catch(() => {
      // An errored stream has already dropped its queued data.
    })
  }

  function startReading(
    output: ReadableStreamDefaultController<Uint8Array>,
  ): Promise<void> {
    const abort = () => {
      if (signal) {
        output.error(fileAbortError(signal, 'Attachment read aborted'))
      }

      void stop(signal?.reason)
    }

    signal?.addEventListener('abort', abort, { once: true })

    return readChunks(
      attachment,
      { maxBytes, onProgress, signal: controller.signal },
      (chunk) => writer.write(chunk),
    )
      .then(() => writer.close())
      .catch((error) => writer.abort(error).catch(() => {}))
      .finally(() => signal?.removeEventListener('abort', abort))
  }

  return new ReadableStream<Uint8Array>(
    {
      async pull(output) {
        checkAbort(signal)
        pumping ??= startReading(output)

        const next = await reader.read().catch((error: unknown) => {
          checkAbort(signal)
          throw error
        })

        checkAbort(signal)
        if (next.done) {
          output.close()
        } else {
          output.enqueue(next.value)
        }
      },
      async cancel(reason: unknown) {
        await stop(reason)
        await pumping
      },
    },
    { highWaterMark: 0 },
  )
}

function withReadProgress(
  consume: ChunkConsumer,
  { signal, onProgress }: Pick<ReadOptions, 'signal' | 'onProgress'>,
  reportedSize?: number,
): ChunkConsumer {
  if (!onProgress) {
    return consume
  }

  let bytesRead = 0

  return async (bytes) => {
    await consume(bytes)
    checkAbort(signal)
    bytesRead += bytes.byteLength
    onProgress({ bytesRead, reportedSize })
  }
}

function validateRead(attachment: Attachment, options: ReadOptions) {
  validateReadOptions(options)

  if (attachment.size !== undefined && attachment.size > options.maxBytes) {
    throw fileError('E_ONYXIA_FILE_TOO_LARGE', 'Attachment exceeds maxBytes')
  }
}

function validateReadOptions({ maxBytes, signal }: ReadOptions) {
  if (maxBytes === undefined) {
    throw fileError('E_ONYXIA_FILE_INVALID_LIMIT', 'Expected maxBytes')
  }

  validateByteLimit(maxBytes, 'maxBytes')
  checkAbort(signal)
}

function validateStreamInput(
  source: ReadableStream<Uint8Array>,
  options: ReadOptions,
) {
  validateReadOptions(options)
  if (source.locked) {
    throw new TypeError('The file source stream is already locked')
  }
}

/**
 * Read independent bytes. Rejects with RangeError if the file exceeds the limit.
 *
 * @featured
 */
export async function readBytes(
  attachment: Attachment,
  options: ReadOptions,
): Promise<Uint8Array<ArrayBuffer>> {
  return collectReadBytes(attachment, options)
}

/** Read up to maxBytes from the beginning, even when the whole attachment is larger. */
export async function readPrefix(
  attachment: Attachment,
  options: ReadOptions,
): Promise<Uint8Array<ArrayBuffer>> {
  return collectReadBytes(attachment, options, 0)
}

/** Read up to maxBytes from a zero-based byte offset. A range can end at or beyond EOF. */
export async function readRange(
  attachment: Attachment,
  start: number,
  options: ReadOptions,
): Promise<Uint8Array<ArrayBuffer>> {
  return collectReadBytes(attachment, options, start ?? NaN)
}

async function collectReadBytes(
  attachment: Attachment,
  options: ReadOptions,
  start?: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = []
  let length = 0

  await readBoundedChunks(
    attachment,
    options,
    (bytes) => {
      chunks.push(bytes)
      length += bytes.length
    },
    start,
  )

  const result = new Uint8Array(length)
  let offset = 0

  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.length
  }

  return result
}

/**
 * Read a bounded attachment as a Blob for multipart uploads and other Blob consumers.
 * The result retains its bytes and reported MIME type after the attachment is released.
 */
export async function readBlob(
  attachment: Attachment,
  options: ReadOptions,
): Promise<Blob> {
  const parts: Uint8Array<ArrayBuffer>[] = []

  await readChunks(attachment, options, (chunk) => {
    parts.push(
      chunk.buffer instanceof ArrayBuffer
        ? new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)
        : new Uint8Array(chunk),
    )
  })

  return new Blob(parts, { type: attachment.mimeType })
}

/** Byte limit, cancellation, and decoding options for a text read. */
export interface ReadTextOptions extends ReadOptions {
  /** Encoding label accepted by the runtime TextDecoder. Defaults to UTF-8. */
  encoding?: string
  /** Reject malformed input instead of replacing invalid sequences. Defaults to false. */
  fatal?: boolean
}

/**
 * Decode a bounded text attachment, including sequences split across chunks.
 *
 * @featured
 */
export async function readText(
  attachment: Attachment,
  { encoding, fatal, ...options }: ReadTextOptions,
): Promise<string> {
  const decoder = new TextDecoder(encoding, { fatal })
  const chunks: string[] = []

  await readChunks(attachment, options, (bytes) => {
    chunks.push(decoder.decode(bytes, { stream: true }))
  })

  chunks.push(decoder.decode())
  return chunks.join('')
}

/**
 * Borrow a readable attachment for a separate consumer. The original owner's release
 * waits until the borrower releases this reference and its active reads finish.
 */
export function borrowAttachment(attachment: Attachment): Attachment {
  const resource = activeResource(attachment)
  const borrow = borrowResource(resource)

  return ownAttachment(attachment, borrow.uri, resource.backend, borrow.release)
}

/** A URI borrow keeps an attachment's backing resource alive until the borrower releases it. */
export interface AttachmentUri {
  /** Temporary read-only URI for an API that requires a URL or path. */
  readonly uri: string
  /** Finish this borrow. Safe to call more than once. */
  release(): void
}

/**
 * Borrow a temporary URI for a preview or another client API. Release the borrow after
 * the consumer stops using the URI. The attachment owner must still release the attachment.
 */
export function borrowAttachmentUri(attachment: Attachment): AttachmentUri {
  return borrowResource(activeResource(attachment))
}

async function withBorrowedAttachment<T>(
  attachment: Attachment,
  use: (borrowed: Attachment) => Promise<T>,
): Promise<T> {
  const borrowed = borrowAttachment(attachment)

  try {
    return await use(borrowed)
  } finally {
    await release(borrowed)
  }
}

function borrowResource(resource: Resource): AttachmentUri {
  let finish!: () => void
  const borrowed = new Promise<void>((resolve) => {
    finish = resolve
  })

  resource.uses.add(borrowed)

  return {
    uri: resource.uri,
    release() {
      resource.uses.delete(borrowed)
      finish()
    },
  }
}

function activeResource(attachment: Attachment): Resource {
  const resource = resources.get(attachment)

  if (!resource) {
    throw fileError('E_ONYXIA_FILE_INVALID_ATTACHMENT', 'Invalid attachment')
  }

  if (resource.released) {
    throw fileError('E_ONYXIA_FILE_RELEASED', 'Attachment is released')
  }

  return resource
}

/**
 * Invalidate the reference, wait for active reads and borrows, and release its backing resource. Retry if cleanup fails.
 *
 * @featured
 */
export async function release(attachment: Attachment): Promise<void> {
  const resource = resources.get(attachment)

  if (!resource) {
    throw fileError('E_ONYXIA_FILE_INVALID_ATTACHMENT', 'Invalid attachment')
  }

  resource.released = true
  resource.cleanup ??= (async () => {
    await Promise.allSettled(resource.uses)
    await resource.dispose()
  })().catch((error) => {
    resource.cleanup = undefined
    throw error
  })

  await resource.cleanup
}

/**
 * Release every attachment in the collection before settling.
 * Failed cleanups are reported together in an AggregateError and can be retried.
 * If iteration fails, release all attachments yielded so far and include the iteration error.
 *
 * @featured
 */
export async function releaseAll(
  attachments: Iterable<Attachment>,
): Promise<void> {
  const unique = new Set<Attachment>()
  const failures: unknown[] = []

  try {
    for (const attachment of attachments) {
      unique.add(attachment)
    }
  } catch (error) {
    failures.push(error)
  }

  const cleanup = await Promise.allSettled(Array.from(unique, release))

  for (const outcome of cleanup) {
    if (outcome.status === 'rejected') {
      failures.push(outcome.reason)
    }
  }

  if (failures.length) {
    throw new AggregateError(failures, 'Could not release attachments')
  }
}

function disposeTemporaryFile(uri: string, backend: AttachmentBackend) {
  if (backend === 'web') {
    return URL.revokeObjectURL(uri)
  }

  if (backend === 'linux') {
    if (process.env.ONE_PLATFORM === 'linux') {
      return import('onyxia/files/linux-picker-cleanup.js').then(
        ({ releaseLinuxPickerFile }) => releaseLinuxPickerFile(uri),
      )
    }

    return deleteLinuxFile(uri)
  }

  return One.FileSystem.getInfo(uri).then(async (info) => {
    if (info.exists && info.isDirectory) {
      throw new Error('The temporary attachment path is now a directory')
    }

    if (info.exists) {
      await One.FileSystem.delete(uri)
    }
  })
}

/** Whether the destination committed the bytes, was dismissed, or is unavailable. */
export type SaveResult = 'saved' | 'cancelled' | 'unsupported'

/** A staged writer for a chosen destination. */
export interface SaveWriter {
  /** Stage bytes in order. Each write finishes before the next chunk is sent. */
  write(bytes: Uint8Array): Promise<void>
  /** Commit staged bytes. Resolve only after the output is in place. */
  close(): Promise<void>
  /** Discard staged bytes, preserve any prior destination contents, and reject if cleanup fails. */
  abort(): Promise<void>
}

/** A destination chosen by the app or platform. */
export interface SaveDestination {
  /** Open a writer without committing or replacing existing contents. */
  createWritable(): Promise<SaveWriter>
}

/** Ask the app for a destination, a dismissal, or an unavailable capability. */
export type SaveDestinationPicker = (options: {
  /** Suggested base name for the exported file. */
  suggestedName: string
  /** Optional MIME type describing the exported bytes. */
  mimeType?: string
  /** Cancellation requested by the caller. */
  signal?: AbortSignal
}) => Promise<SaveDestination | 'cancelled' | 'unsupported'>

let saving = false

/** Options for saving generated bytes. */
export interface SaveOptions {
  /** Browser filter suffix such as '.tar.gz'. Requires mimeType. Invalid suffixes are ignored. */
  extension?: string
  /** Optional format hint for the destination picker. */
  mimeType?: string
  /** Abort before committing the destination with an AbortError. */
  signal?: AbortSignal
  /** Supply the destination selection backend for this call. */
  destinationPicker?: SaveDestinationPicker
}

/** Save bytes from a client event. Resolves to saved only after the platform confirms the output. */
export async function saveAs(
  name: string,
  bytes: Uint8Array,
  { signal, mimeType, extension, destinationPicker }: SaveOptions = {},
): Promise<SaveResult> {
  const picker = destinationPicker ?? defaultSavePicker(extension)

  if (!picker && !canSaveNatively()) {
    return 'unsupported'
  }

  return withSaveDialog(name, async () => {
    checkSaveAbort(signal)

    const snapshot = new Uint8Array(bytes)

    if (!picker && process.env.ONE_PLATFORM === 'macos') {
      const { nativeSaveAs } = await import('onyxia/files/native-save.macos.js')

      return destinationOperation(() =>
        nativeSaveAs(name, snapshot.buffer, signal),
      )
    }

    if (!picker && process.env.ONE_PLATFORM === 'ios') {
      const { nativeSaveAs } = await import('onyxia/files/native-save.ios.js')

      return destinationOperation(() =>
        nativeSaveAs(name, snapshot.buffer, signal),
      )
    }

    if (!picker) {
      return 'unsupported'
    }

    const destination = await chooseSaveDestination(picker, {
      suggestedName: name,
      mimeType,
      signal,
    })

    if (typeof destination === 'string') {
      return destination
    }

    checkSaveAbort(signal)

    const output = await openFileOutput(() => destination.createWritable(), {
      signal,
    })

    try {
      checkSaveAbort(signal)
      await output.write(snapshot)
      checkSaveAbort(signal)
      await output.close()
    } catch (error) {
      return await discardFailedOutput(output, error)
    }

    return 'saved'
  })
}

/** Size limit, progress, cancellation, and optional destination picker for a streamed export. */
export interface SaveStreamOptions extends ReadOptions, SaveOptions {}

/** Size limit, progress, cancellation, and optional suggested name for an attachment export. */
export interface SaveAttachmentOptions extends SaveStreamOptions {
  /** Suggested destination name. Defaults to the attachment name with path separators replaced. */
  name?: string
}

/**
 * Save an attachment from a client event using bounded chunks. Holds a borrow until the save settles.
 * Aborting stops the data transfer and requests dismissal of an open macOS save panel.
 * UIKit takes ownership of the export once its dialog is shown.
 *
 * @featured
 */
export async function saveAttachmentAs(
  attachment: Attachment,
  {
    name = suggestFileName(attachment.name),
    mimeType = attachment.mimeType,
    maxBytes,
    signal,
    onProgress,
    extension,
    destinationPicker,
  }: SaveAttachmentOptions,
): Promise<SaveResult> {
  const picker = destinationPicker ?? defaultSavePicker(extension)

  if (!picker && !canSaveNatively()) {
    return 'unsupported'
  }

  return withBorrowedAttachment(attachment, (source) => {
    const options = { maxBytes, signal, onProgress }

    validateRead(source, options)

    return saveFromWriter(name, picker, { signal, mimeType }, (openOutput) =>
      writeAttachment(source, options, openOutput),
    )
  })
}

/**
 * Export a generated byte stream from a client event using a size limit.
 * Browsers choose a destination before reading. Apple targets stage the bytes before showing a dialog.
 *
 * @featured
 */
export async function saveStreamAs(
  name: string,
  source: ReadableStream<Uint8Array>,
  {
    maxBytes,
    signal,
    onProgress,
    mimeType,
    destinationPicker,
    extension,
  }: SaveStreamOptions,
): Promise<SaveResult> {
  const picker = destinationPicker ?? defaultSavePicker(extension)

  if (!picker && !canSaveNatively()) {
    return 'unsupported'
  }

  const options = { maxBytes, signal, onProgress }

  validateStreamInput(source, options)
  return saveFromWriter(name, picker, { signal, mimeType }, (openOutput) =>
    writeStream(source, options, openOutput),
  )
}

async function saveFromWriter(
  name: string,
  picker: SaveDestinationPicker | undefined,
  { signal, mimeType }: SaveOptions,
  write: (openOutput: () => Promise<SaveWriter>) => Promise<number>,
): Promise<SaveResult> {
  return withSaveDialog(name, async () => {
    if (
      !picker &&
      (process.env.ONE_PLATFORM === 'macos' ||
        process.env.ONE_PLATFORM === 'ios')
    ) {
      const { withStagedFile } = await import('onyxia/files/staged-file.js')

      return withStagedFile(name, signal, async (source) => {
        await write(() =>
          openFileOutput(() => openNativeOutput(source), { signal }),
        )

        checkAbort(signal)
        if (process.env.ONE_PLATFORM === 'macos') {
          const { saveStagedCopy } = await import('onyxia/files/native-save.macos.js')

          checkAbort(signal)
          return destinationOperation(() =>
            saveStagedCopy(name, source.uri, signal),
          )
        }

        if (process.env.ONE_PLATFORM === 'ios') {
          const { exportCopy } = await import('onyxia/files/native-save.ios.js')

          checkAbort(signal)
          return destinationOperation(() => exportCopy(source.uri, signal))
        }

        return 'unsupported'
      })
    }

    if (!picker) {
      return 'unsupported'
    }

    const destination = await chooseSaveDestination(picker, {
      suggestedName: name,
      mimeType,
      signal,
    })

    if (typeof destination === 'string') {
      return destination
    }

    await write(() =>
      openFileOutput(() => destination.createWritable(), { signal }),
    )

    return 'saved'
  })
}

type DestinationErrorCode =
  | 'E_ONYXIA_FILE_SAVE_FAILED'
  | 'E_ONYXIA_FILE_STORE_FAILED'

async function openFileOutput(
  open: () => Promise<SaveWriter>,
  { code, signal }: { code?: DestinationErrorCode; signal?: AbortSignal } = {},
): Promise<SaveWriter> {
  const writer = await destinationOperation(open, code).catch(
    (error: unknown) => {
      if (code === 'E_ONYXIA_FILE_STORE_FAILED') {
        checkAbort(signal, 'File storage aborted')
      } else {
        checkSaveAbort(signal)
      }

      throw error
    },
  )

  return {
    write: (bytes) => destinationOperation(() => writer.write(bytes), code),
    close: () => destinationOperation(() => writer.close(), code),
    abort: () => writer.abort(),
  }
}

async function destinationOperation<T>(
  operation: () => Promise<T>,
  code: DestinationErrorCode = 'E_ONYXIA_FILE_SAVE_FAILED',
): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (isFileError(error)) {
      throw error
    }

    const message =
      code === 'E_ONYXIA_FILE_STORE_FAILED'
        ? 'Could not store file'
        : 'Could not save file'

    throw fileError(code, message, {
      cause: error,
    })
  }
}

async function withSaveDialog(
  name: string,
  save: () => Promise<SaveResult>,
): Promise<SaveResult> {
  assertFileName(name)
  if (saving || (usesSharedNativeFileDialogs() && picking)) {
    throw fileError(
      'E_ONYXIA_FILE_BUSY',
      saving
        ? 'A save dialog is already active'
        : 'An attachment picker is already open',
    )
  }

  saving = true
  try {
    return await save()
  } finally {
    saving = false
  }
}

async function chooseSaveDestination(
  picker: SaveDestinationPicker,
  options: Parameters<SaveDestinationPicker>[0],
) {
  const { signal } = options

  try {
    const destination = await picker.call(globalThis, options)

    checkSaveAbort(signal)
    return destination
  } catch (error) {
    checkSaveAbort(signal)
    if (isAbortError(error)) {
      return 'cancelled' as const
    }

    if (isFileError(error)) {
      throw error
    }

    throw fileError(
      'E_ONYXIA_FILE_SAVE_FAILED',
      'Could not choose a save destination',
      {
        cause: error,
      },
    )
  }
}

function canSaveNatively() {
  return (
    process.env.ONE_PLATFORM === 'macos' || process.env.ONE_PLATFORM === 'ios'
  )
}

/**
 * Suggest a base name from display text. Replaces path separators and NUL with underscores
 * and uses "attachment" for an empty name, ".", or "..".
 * The chosen destination may apply additional naming rules.
 */
export function suggestFileName(name: string): string {
  if (!name || name === '.' || name === '..') {
    return 'attachment'
  }

  return name.replace(/[/\\\0]/g, '_')
}

function assertFileName(name: string) {
  if (!name || name === '.' || name === '..' || /[/\\\0]/.test(name)) {
    throw fileError(
      'E_ONYXIA_FILE_INVALID_NAME',
      'Expected a file name without path separators',
    )
  }
}

/** Location of an app-private copy managed by Onyxia. */
export interface StoredFileLocation {
  /** Stable storage ID. Records created before this field was introduced may omit it. */
  readonly id?: string
  /** Storage URI at the time this location was recorded. */
  readonly uri: string
}

/** A durable app-private file owned by the caller. Persist the full record to retain its display metadata. */
export interface StoredFile extends StoredFileLocation {
  /** Original display name. */
  readonly name: string
  /** Original or caller-supplied media type, when known. */
  readonly mimeType?: string
  /** Dimensions and duration saved with the record, when known. */
  readonly media?: AttachmentMedia
  /** Number of bytes committed. */
  readonly size: number
}

/** A stored location discovered in the app's current documents directory. */
export interface StoredFileEntry extends StoredFileLocation {
  /** Stable storage ID used to match the entry to an app record. */
  readonly id: string
}

/** Result of listing the copies currently present in app-private storage. */
export type ListStoredResult =
  | { status: 'listed'; files: readonly StoredFileEntry[] }
  | { status: 'unsupported' }

/**
 * List current Onyxia file locations for reconciliation with the app's own records.
 * Run after any in-flight storage work in other instances of the app has settled.
 */
export async function listStoredFiles(): Promise<ListStoredResult> {
  const backend = await storedFilesBackend()

  if (!backend?.readDirectory) {
    return { status: 'unsupported' }
  }

  const { directory } = backend
  const info = await backend.getInfo(directory.uri)

  if (!info.exists) {
    return { status: 'listed', files: [] }
  }

  const entries = await backend.readDirectory(directory.uri)
  const exclusive = await exclusiveStoredFiles(backend)
  const files: StoredFileEntry[] = []

  for (const entry of entries) {
    if (entry.isDirectory) {
      continue
    }

    const id = storedFileId(entry)

    if (!id || entry.name !== id) {
      continue
    }

    const { uri } = backend.file(id)

    if (
      entry.uri === uri &&
      typeof storedAccess.get(uri) !== 'string' &&
      !exclusive.has(uri)
    ) {
      files.push({ id, uri })
    }
  }

  return { status: 'listed', files }
}

/** Whether an app-owned file was reopened, was missing, is busy, or is unsupported. */
export type OpenStoredResult =
  | { status: 'opened'; attachment: Attachment }
  | { status: 'missing' | 'busy' | 'unsupported' }

// Track local operations for inventory and environments without cross-tab locks.
const storedAccess = new Map<string, number | 'removing' | 'writing'>()

/** Options for reopening an app-private stored file. */
export interface OpenStoredOptions {
  /** Abort before handing an attachment to the caller. */
  signal?: AbortSignal
}

/**
 * Open a stored copy for bounded reads. An inventory entry uses its ID as the display name.
 * Release the returned attachment when done.
 * That release leaves the stored file in place. Remove it separately with removeStoredFile.
 */
export async function openStoredFile(
  stored: StoredFile | StoredFileEntry,
  { signal }: OpenStoredOptions = {},
): Promise<OpenStoredResult> {
  const location = { id: stored?.id, uri: stored?.uri }
  const metadata =
    stored && typeof stored === 'object' && 'name' in stored
      ? {
          name: stored.name,
          mimeType: stored.mimeType,
          media: stored.media ? { ...stored.media } : undefined,
        }
      : undefined

  const backend = await storedFilesBackend()

  if (!backend) {
    return { status: 'unsupported' }
  }

  const checkOpeningAbort = () =>
    checkAbort(signal, 'Opening the stored file was aborted')

  checkOpeningAbort()

  const file = resolveStoredFile(location, backend)
  const access = storedAccess.get(file.uri)

  if (typeof access === 'string') {
    return { status: 'busy' }
  }

  storedAccess.set(file.uri, (access ?? 0) + 1)

  let attachment: Attachment | undefined
  let unlock: ReleaseStoredLock | undefined
  const close = () => {
    const count = storedAccess.get(file.uri)

    if (typeof count === 'number' && count > 1) {
      storedAccess.set(file.uri, count - 1)
    } else {
      storedAccess.delete(file.uri)
    }

    return unlock?.()
  }

  try {
    unlock = await lockStoredFile(backend, file.uri, 'shared')
    checkOpeningAbort()

    if (!unlock) {
      return { status: 'busy' }
    }

    attachment = await openStoredAttachment(
      metadata ?? { name: file.name },
      file,
      backend,
      close,
      checkOpeningAbort,
    ).catch((error: unknown) => {
      checkOpeningAbort()
      throw error
    })

    if (signal?.aborted && attachment) {
      await release(attachment)
    }

    checkOpeningAbort()
    return attachment ? { status: 'opened', attachment } : { status: 'missing' }
  } finally {
    if (!attachment) {
      await close()
    }
  }
}

async function openStoredAttachment(
  { name, mimeType, media }: Pick<StoredFile, 'name' | 'mimeType' | 'media'>,
  file: StoredTarget,
  backend: StoredBackend,
  close: ReleaseStoredLock,
  checkOpeningAbort: () => void,
): Promise<Attachment | undefined> {
  const storage = browserStorage()

  if (storage) {
    let blob: Blob

    try {
      const parent = await browserStoredDirectory(storage, backend.directory)
      const entry = await parent.getFileHandle(file.name, { create: false })

      blob = await entry.getFile()
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === 'NotFoundError' || error.name === 'TypeMismatchError')
      ) {
        return
      }

      throw error
    }

    checkOpeningAbort()

    const uri = URL.createObjectURL(blob)

    return ownAttachment(
      {
        name,
        size: blob.size,
        mimeType: mimeType || blob.type || undefined,
        media,
      },
      uri,
      'web',
      () => {
        URL.revokeObjectURL(uri)
        return close()
      },
    )
  }

  const info = await backend.getInfo(file.uri)

  checkOpeningAbort()
  if (!info.exists || info.isDirectory) {
    return
  }

  return ownAttachment(
    { name, size: info.size, mimeType, media },
    file.uri,
    backend.kind,
    close,
  )
}

/** Optional display metadata and cancellation when opening an app-owned local file. */
export interface OpenLocalAttachmentOptions extends StoreFileOptions {
  /** Use this display name instead of the file URL's last path component. */
  name?: string
  /** Abort opening before an attachment is returned. */
  signal?: AbortSignal
}

/** Whether an existing local file was opened, missing, or unavailable on this target. */
export type OpenLocalAttachmentResult =
  | { status: 'opened'; attachment: Attachment }
  | { status: 'missing' | 'unsupported' }

/**
 * Open a caller-owned local file URL for bounded attachment reads.
 * Keep the source available until release settles. Releasing the attachment leaves the original in place.
 * On Apple and Linux targets, paths that do not resolve to regular files return `missing`.
 * Percent-encode whitespace that URL parsing would discard, such as a trailing space in a filename.
 */
export async function openLocalAttachment(
  uri: string,
  { name, mimeType, media, signal }: OpenLocalAttachmentOptions = {},
): Promise<OpenLocalAttachmentResult> {
  const backend = localAttachmentBackend()

  if (!backend) {
    return { status: 'unsupported' }
  }

  const abortMessage = 'Opening the local file was aborted'

  checkAbort(signal, abortMessage)

  const url = parseLocalAttachmentUri(uri)
  const mediaSnapshot = media ? { ...media } : undefined

  if (name !== undefined) {
    assertFileName(name)
  }

  const info = await localFileInfo(url, backend === 'linux').catch(
    (error: unknown) => {
      checkAbort(signal, abortMessage)
      throw error
    },
  )

  checkAbort(signal, abortMessage)
  if (!info.exists) {
    return { status: 'missing' }
  }

  const displayName =
    name ?? decodeURIComponent(url.pathname.split('/').at(-1) ?? '')

  return {
    status: 'opened',
    attachment: ownAttachment(
      { name: displayName, size: info.size, mimeType, media: mediaSnapshot },
      url.href,
      backend,
      () => {},
    ),
  }
}

/** A readable local file URL and metadata supplied by a native integration. */
export interface LocalFileInput
  extends Omit<OpenLocalAttachmentOptions, 'signal'> {
  /** Absolute file URL that the caller has permission to read. */
  uri: string
}

/** Limit and cancel a batch of caller-owned local files. */
export interface AttachLocalFilesOptions extends SelectionLimits {
  /** Abort before handing the attachments to the caller. */
  signal?: AbortSignal
}

/** Result of local intake. A missing entry includes its zero-based input index. */
export type AttachLocalFilesResult =
  | AttachResult
  | { status: 'missing'; index: number }

/**
 * Attach local files from a native integration and validate them as one selection.
 * Keep the original files accessible until every returned attachment is released.
 * Releasing the attachments leaves the originals in place.
 */
export async function attachLocalFiles(
  files: readonly LocalFileInput[],
  { signal, ...selectionLimits }: AttachLocalFilesOptions = {},
): Promise<AttachLocalFilesResult> {
  if (!localAttachmentBackend()) {
    return { status: 'unsupported' }
  }

  const abortMessage = 'Opening local attachments was aborted'
  const limits = resolveSelectionLimits(selectionLimits)

  checkAbort(signal, abortMessage)
  if (limits.maxFiles !== undefined && files.length > limits.maxFiles) {
    return { status: 'rejected', reason: 'too-many-files' }
  }

  const requested = files.map(({ uri, name, mimeType, media }) => ({
    uri,
    name,
    mimeType,
    media: media ? { ...media } : undefined,
  }))

  const attachments: Attachment[] = []
  let transferred = false

  try {
    for (const [index, { uri, ...metadata }] of requested.entries()) {
      const result = await openLocalAttachment(uri, { ...metadata, signal })

      if (result.status === 'opened') {
        attachments.push(result.attachment)
      }

      checkAbort(signal, abortMessage)
      if (result.status === 'missing') {
        return { status: 'missing', index }
      }

      if (result.status === 'unsupported') {
        return { status: 'unsupported' }
      }
    }

    const reason = rejectSelection(attachments, limits)

    if (reason) {
      return { status: 'rejected', reason }
    }

    transferred = true
    return { status: 'attached', attachments }
  } finally {
    if (!transferred) {
      await releaseAll(attachments)
    }
  }
}

function parseLocalAttachmentUri(uri: string): URL {
  try {
    const url = new URL(uri)

    if (
      url.protocol === 'file:' &&
      uri.startsWith('file:///') &&
      !url.host &&
      !/[?#\\\t\r\n]/.test(uri) &&
      uri.charCodeAt(uri.length - 1) > 32
    ) {
      const path = decodeURIComponent(url.pathname)

      if (!path.includes('\0') && !/%2f/i.test(url.pathname)) {
        return url
      }
    }
  } catch (error) {
    throw fileError(
      'E_ONYXIA_FILE_INVALID_LOCAL_URI',
      'Expected an absolute local file URL',
      { cause: error },
    )
  }

  throw fileError(
    'E_ONYXIA_FILE_INVALID_LOCAL_URI',
    'Expected an absolute local file URL',
  )
}

async function localFileInfo(
  url: URL,
  linux: boolean,
): Promise<{ exists: boolean; size?: number }> {
  if (process.env.ONE_PLATFORM === 'linux' && linux) {
    const { stat } = await import('node:fs/promises')

    try {
      const info = await stat(url)

      return { exists: info.isFile(), size: info.size }
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        (error.code === 'ENOENT' || error.code === 'ENOTDIR')
      ) {
        return { exists: false }
      }

      throw error
    }
  }

  let info = await One.FileSystem.getInfo(url.href)

  if (!info.exists || info.isDirectory) {
    return { exists: false }
  }

  const foundation =
    process.env.ONE_PLATFORM === 'macos'
      ? await import('one/macos/Foundation')
      : process.env.ONE_PLATFORM === 'ios'
        ? await import('one/ios/Foundation')
        : undefined

  if (foundation) {
    const target = foundation.NSURL.initFileURLWithPath(
      decodeURIComponent(url.pathname),
    )

    const resolved = target.resolvingSymlinksInPath
    const regular = (
      resolved ? foundation.NSURL.initString(resolved) : target
    )?.getResourceValue('isRegularFileKey').$out.value

    if (regular !== true && regular !== 1) {
      return { exists: false }
    }

    if (resolved && resolved !== url.href) {
      info = await One.FileSystem.getInfo(resolved)
    }
  }

  return { exists: info.exists && !info.isDirectory, size: info.size }
}

/** Result of removing a stored copy. Busy means the file has an open reference or a write or removal in progress. */
export type RemoveStoredResult = 'removed' | 'missing' | 'busy' | 'unsupported'

/**
 * Remove a stored copy after releasing any attachments opened from it.
 * Resolves the record inside this module's current app-private storage directory.
 */
export async function removeStoredFile(
  stored: StoredFileLocation,
): Promise<RemoveStoredResult> {
  const location = { id: stored?.id, uri: stored?.uri }
  const backend = await storedFilesBackend()

  if (!backend) {
    return 'unsupported'
  }

  const file = resolveStoredFile(location, backend)
  const { uri } = file

  if (storedAccess.has(uri)) {
    return 'busy'
  }

  storedAccess.set(uri, 'removing')

  let unlock: ReleaseStoredLock | undefined

  try {
    unlock = await lockStoredFile(backend, uri, 'exclusive')

    if (!unlock) {
      return 'busy'
    }

    const info = await backend.getInfo(uri)

    if (!info.exists || info.isDirectory) {
      return 'missing'
    }

    return (await deleteStoredOutput(file, backend)) ? 'removed' : 'missing'
  } finally {
    storedAccess.delete(uri)
    await unlock?.()
  }
}

function resolveStoredFile(
  stored: StoredFileLocation,
  backend: StoredBackend,
): StoredTarget {
  const id = storedFileId(stored)

  if (!id) {
    throw fileError(
      'E_ONYXIA_FILE_INVALID_STORED_URI',
      'Invalid stored file URI',
    )
  }

  const file = backend.file(id)

  if (!matchesStoredLocation(stored, file.uri)) {
    throw fileError(
      'E_ONYXIA_FILE_INVALID_STORED_URI',
      'Invalid stored file URI',
    )
  }

  return file
}

/** Whether the current client stored the bytes in the app's private documents folder. */
export type StoreResult =
  | { status: 'stored'; file: StoredFile }
  | { status: 'unsupported' }

/** Metadata and cancellation for storing generated bytes in app-private storage. */
export interface StoreFileOptions {
  /** Abort before committing the stored copy. */
  signal?: AbortSignal
  /** Media type to record with the file. It describes the bytes supplied by the caller. */
  mimeType?: string
  /** Optional dimensions and duration for the generated bytes. */
  media?: AttachmentMedia
}

/**
 * Save an independent copy in app-private storage. Each call uses a new URI.
 * The result is returned after the storage backend commits the copy. Persist it for openStoredFile and removeStoredFile.
 */
export async function storeFile(
  name: string,
  bytes: Uint8Array,
  { mimeType, media, signal }: StoreFileOptions = {},
): Promise<StoreResult> {
  if (!canStoreFiles()) {
    return { status: 'unsupported' }
  }

  assertFileName(name)
  checkAbort(signal)

  const snapshot = new Uint8Array(bytes)

  return writeStoredFile({ name, mimeType, media }, signal, (openOutput) =>
    writeChunks((consume) => consume(snapshot), signal, openOutput),
  )
}

/** Byte limit, cancellation, progress, and metadata for app-private stream storage. */
export interface StoreStreamOptions extends ReadOptions, StoreFileOptions {}

/**
 * Consume a byte stream into app-private documents. Use the returned record to reopen it.
 * Once reading starts, a failure or abort cancels the source and removes incomplete output.
 */
export async function storeStream(
  name: string,
  source: ReadableStream<Uint8Array>,
  options: StoreStreamOptions,
): Promise<StoreResult> {
  if (!canStoreFiles()) {
    return { status: 'unsupported' }
  }

  assertFileName(name)

  const { mimeType, media, signal, maxBytes, onProgress } = options
  const read = { signal, maxBytes, onProgress }

  validateStreamInput(source, read)

  return writeStoredFile({ name, mimeType, media }, signal, (openOutput) =>
    writeStream(source, read, openOutput),
  )
}

/**
 * Copy a temporary attachment to app-private documents in bounded chunks.
 * Cancellation or a failed read removes the incomplete copy. A borrow keeps the source alive until the copy settles.
 *
 * @featured
 */
export async function storeAttachment(
  attachment: Attachment,
  options: ReadOptions,
): Promise<StoreResult> {
  if (!canStoreFiles()) {
    return { status: 'unsupported' }
  }

  const { maxBytes, signal, onProgress } = options
  const read = { maxBytes, signal, onProgress }

  return withBorrowedAttachment(attachment, (source) => {
    validateRead(source, read)

    return writeStoredFile(source, signal, (openOutput) =>
      writeAttachment(source, read, openOutput),
    )
  })
}

function writeAttachment(
  attachment: Attachment,
  options: ReadOptions,
  openOutput: () => Promise<SaveWriter>,
) {
  return writeChunks(
    (consume) => readChunks(attachment, options, consume),
    options.signal,
    openOutput,
  )
}

function writeStream(
  source: ReadableStream<Uint8Array>,
  options: ReadOptions,
  openOutput: () => Promise<SaveWriter>,
) {
  return writeChunks(
    (consume) =>
      consumeStream(source, options, withReadProgress(consume, options)),
    options.signal,
    openOutput,
  )
}

async function writeChunks(
  read: (consume: ChunkConsumer) => void | Promise<void>,
  signal: AbortSignal | undefined,
  openOutput: () => Promise<SaveWriter>,
) {
  let output: SaveWriter | undefined
  let size = 0

  try {
    checkAbort(signal)
    await read(async (chunk) => {
      output ??= await openOutput()
      checkAbort(signal)
      await output.write(chunk)
      size += chunk.byteLength
    })

    checkAbort(signal)
    output ??= await openOutput()
    checkAbort(signal)
    await output.close()
    return size
  } catch (error) {
    if (output) {
      return discardFailedOutput(output, error)
    }

    throw error
  }
}

async function discardFailedOutput(
  output: SaveWriter,
  failure: unknown,
): Promise<never> {
  try {
    await output.abort()
  } catch (cleanup) {
    throw new AggregateError(
      [failure, cleanup],
      'Could not write or discard the file output',
    )
  }

  throw failure
}

type StorageFile = InstanceType<typeof One.FileSystem.File>
type StorageDirectory = InstanceType<typeof One.FileSystem.Directory>

async function openStoredOutput(
  file: StorageFile,
  directory: StorageDirectory,
  onOutputAttempt?: () => void,
): Promise<SaveWriter> {
  await One.FileSystem.makeDirectory(directory.uri)

  const storage = browserStorage()

  if (storage) {
    // Keep one OPFS writer open across chunks. Each One web FileHandle.writeBytes
    // call opens a new writable stream that preserves the preceding data.
    const parent = await browserStoredDirectory(storage, directory)
    const entry = await parent.getFileHandle(file.name, { create: true })

    onOutputAttempt?.()
    return entry.createWritable()
  }

  onOutputAttempt?.()
  return openNativeOutput(file)
}

async function openNativeOutput(file: StorageFile): Promise<SaveWriter> {
  // A native stream may never create the file when the input is empty.
  await file.write(new Uint8Array())
  return file.writableStream().getWriter()
}

async function writeStoredFile(
  { name, mimeType, media }: Pick<StoredFile, 'name' | 'mimeType' | 'media'>,
  signal: AbortSignal | undefined,
  write: (openOutput: () => Promise<SaveWriter>) => Promise<number>,
): Promise<StoreResult> {
  const mediaSnapshot = media ? Object.freeze({ ...media }) : undefined
  const backend = await storedFilesBackend()

  checkAbort(signal, 'File storage aborted')

  if (!backend) {
    return { status: 'unsupported' }
  }

  const id = crypto.randomUUID()
  const file = backend.file(id)

  storedAccess.set(file.uri, 'writing')

  let unlock: ReleaseStoredLock | undefined
  let attemptedOutput = false

  try {
    unlock = await lockStoredFile(backend, file.uri, 'exclusive')

    checkAbort(signal, 'File storage aborted')

    if (!unlock) {
      throw fileError('E_ONYXIA_FILE_BUSY', 'The stored file is busy')
    }

    const size = await write(() =>
      openFileOutput(
        () =>
          file.createWritable(signal, () => {
            attemptedOutput = true
          }),
        { code: 'E_ONYXIA_FILE_STORE_FAILED', signal },
      ),
    )

    return {
      status: 'stored',
      file: {
        id,
        name,
        uri: file.uri,
        size,
        ...(mimeType ? { mimeType } : undefined),
        ...(mediaSnapshot ? { media: mediaSnapshot } : undefined),
      },
    }
  } catch (error) {
    if (!attemptedOutput) {
      throw error
    }

    try {
      const info = await backend.getInfo(file.uri)

      if (info.exists && !info.isDirectory) {
        await deleteStoredOutput(file, backend)
      }
    } catch (cleanup) {
      throw new AggregateError(
        [error, cleanup],
        'Could not write or clean up the stored file',
      )
    }

    throw error
  } finally {
    storedAccess.delete(file.uri)
    await unlock?.()
  }
}

async function storedFilesBackend(): Promise<StoredBackend | undefined> {
  if (process.env.ONE_PLATFORM === 'linux') {
    const namespace = linuxFilesNamespace()

    if (namespace) {
      const { linuxStoredFiles } = await import('onyxia/files/linux-store.js')

      return linuxStoredFiles(namespace)
    }

    return
  }

  if (!canAccessStoredFiles()) {
    return
  }

  const { Directory, File, Paths } = One.FileSystem
  const directory = new Directory(Paths.document, 'onyxia-files')
  const isSymbolicLink = await appleStorageLinkChecker()
  const assertDirectory = () => {
    if (isSymbolicLink?.(directory.uri)) {
      throw new Error('The app-private storage directory is a symbolic link')
    }
  }

  const assertFile = (uri: string) => {
    assertDirectory()
    if (isSymbolicLink?.(uri)) {
      throw new Error('The app-private storage file is a symbolic link')
    }
  }

  return {
    directory,
    kind: One.platform === 'web' ? 'web' : 'native',
    file(id) {
      const file = new File(directory, id)

      return {
        name: file.name,
        uri: file.uri,
        async createWritable(_signal, onOutputAttempt) {
          assertFile(file.uri)
          return openStoredOutput(file, directory, onOutputAttempt)
        },
      }
    },
    async getInfo(uri) {
      assertDirectory()

      if (isSymbolicLink?.(uri)) {
        return { exists: false, isDirectory: false }
      }

      return One.FileSystem.getInfo(uri)
    },
    readDirectory:
      typeof One.FileSystem.readDirectory === 'function'
        ? async (uri) => {
            assertDirectory()

            const entries = await One.FileSystem.readDirectory(uri)

            return isSymbolicLink
              ? entries.filter((entry) => !isSymbolicLink(entry.uri))
              : entries
          }
        : undefined,
    async delete(uri) {
      assertFile(uri)
      await One.FileSystem.delete(uri)
    },
  }
}

async function appleStorageLinkChecker() {
  let manager: { destinationOfSymbolicLink(path: string): string }

  if (process.env.ONE_PLATFORM === 'macos') {
    const { FileManager } = await import('one/macos/Foundation')

    manager = FileManager.default
  } else if (process.env.ONE_PLATFORM === 'ios') {
    const { FileManager } = await import('one/ios/Foundation')

    manager = FileManager.default
  } else {
    return
  }

  return (uri: string) => {
    const path = decodeURIComponent(new URL(uri).pathname)

    try {
      return manager.destinationOfSymbolicLink(path) !== undefined
    } catch {
      // Foundation throws for regular paths and paths that do not exist.
      return false
    }
  }
}

async function deleteStoredOutput(file: StoredTarget, backend: StoredBackend) {
  const storage = backend.kind === 'web' ? browserStorage() : undefined

  try {
    if (storage) {
      const directory = await browserStoredDirectory(storage, backend.directory)

      await directory.removeEntry(file.name)
    } else {
      await backend.delete(file.uri)
    }

    return true
  } catch (error) {
    if (error instanceof Error && error.name === 'NotFoundError') {
      return false
    }

    throw error
  }
}

async function browserStoredDirectory(
  storage: BrowserStorage,
  directory: { uri: string },
): Promise<StorageDirectoryHandle> {
  let parent = await storage.getDirectory()

  for (const segment of new URL(directory.uri).pathname
    .split('/')
    .filter(Boolean)) {
    parent = await parent.getDirectoryHandle(decodeURIComponent(segment))
  }

  return parent
}

/**
 * Options for handing bytes to the browser download manager.
 * @platform web
 */
export interface DownloadOptions {
  /** Media type of the download. Defaults to application/octet-stream. */
  mimeType?: string
}

/**
 * Whether the browser received a download request or the target lacks that capability.
 * @platform web
 */
export type DownloadResult = 'requested' | 'unsupported'

type BrowserDownloadDocument = {
  createElement(tag: 'a'): {
    href: string
    download: string
    click(): void
    remove(): void
  }
  body?: { append(anchor: unknown): void }
}

/**
 * Request a download during a user gesture. The browser controls its destination and completion.
 * @platform web
 */
export function download(
  name: string,
  bytes: Uint8Array,
  options?: DownloadOptions,
): DownloadResult {
  const document = browserDownloadDocument()

  if (!document?.body) {
    return 'unsupported'
  }

  assertFileName(name)

  const uri = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], {
      type: options?.mimeType ?? 'application/octet-stream',
    }),
  )

  return requestBrowserDownload(document, uri, name, () =>
    URL.revokeObjectURL(uri),
  )
}

/**
 * Request a browser download using an attachment's existing URL.
 * Dispatches from a user gesture. Attachment release waits briefly for the URL handoff.
 * The default suggested name replaces path separators from the original name.
 * @platform web
 */
export function downloadAttachment(
  attachment: Attachment,
  name = suggestFileName(attachment.name),
): DownloadResult {
  const document = browserDownloadDocument()

  if (!document?.body) {
    return 'unsupported'
  }

  assertFileName(name)

  const borrowed = borrowAttachmentUri(attachment)

  return requestBrowserDownload(document, borrowed.uri, name, borrowed.release)
}

function requestBrowserDownload(
  document: BrowserDownloadDocument,
  uri: string,
  name: string,
  dispose: () => void,
): DownloadResult {
  let requested = false

  try {
    const anchor = document.createElement('a')

    try {
      anchor.href = uri
      anchor.download = name
      document.body?.append(anchor)
      anchor.click()
      requested = true
      return 'requested'
    } finally {
      anchor.remove()
    }
  } finally {
    // Give the browser time to consume the URL after dispatching the click.
    if (requested) {
      setTimeout(dispose, 60_000)
    } else {
      dispose()
    }
  }
}

/** File operations the current runtime exposes. Permissions and picker outcomes are determined when invoked. */
export interface FileCapabilities {
  /** Can pick, read, and release temporary attachments. */
  readonly pick: boolean
  /** Can select photo or video attachments from One's media library. */
  readonly pickMedia: boolean
  /** Can offer One's camera picker. Permissions and recording modes vary by target. */
  readonly captureMedia: boolean
  /** Can attach browser file input and drop values. */
  readonly attachFiles: boolean
  /** Can create a temporary attachment from app-generated bytes. */
  readonly createAttachment: boolean
  /** Can stage a byte stream as a temporary attachment. */
  readonly createAttachmentFromStream: boolean
  /** Can open app-owned local file URLs. */
  readonly openLocalAttachment: boolean
  /** Can reopen or remove app-private copies. */
  readonly openStoredFile: boolean
  /** Can list app-private copies for reconciliation. */
  readonly listStoredFiles: boolean
  /** Can ask for a destination that confirms a committed write. */
  readonly saveAs: boolean
  /** Can write an independent durable file in app-private documents. */
  readonly storeFile: boolean
  /** Can request a browser-managed download. */
  readonly download: boolean
}

/** Query the current client before rendering file actions. On the server all capabilities are false. */
export function getFileCapabilities(): FileCapabilities {
  const openStoredFile = canAccessStoredFiles()

  return {
    pick: pickerBackend() !== undefined,
    pickMedia: mediaPickerBackend(false) !== undefined,
    captureMedia: mediaPickerBackend(true) !== undefined,
    attachFiles: canAttachBrowserFiles(),
    createAttachment: generatedAttachmentBackend() !== undefined,
    createAttachmentFromStream: generatedAttachmentBackend(true) !== undefined,
    openLocalAttachment: localAttachmentBackend() !== undefined,
    openStoredFile,
    listStoredFiles: openStoredFile && canListStoredFiles(),
    saveAs: canSaveNatively() || !!defaultSavePicker(),
    storeFile: canStoreFiles(),
    download: !!browserDownloadDocument()?.body,
  }
}

/**
 * Inspect capabilities and check that the browser grants access to origin-private storage.
 * This check creates no files. Write-time permissions and storage limits may still change.
 */
export async function probeFileCapabilities(): Promise<FileCapabilities> {
  const capabilities = getFileCapabilities()

  if (!capabilities.openStoredFile || One.platform !== 'web') {
    return capabilities
  }

  try {
    const storage = browserStorage()

    if (storage) {
      await storage.getDirectory()
      return capabilities
    }
  } catch {
    // A browser can expose the interfaces while denying access in this context.
  }

  return {
    ...capabilities,
    createAttachmentFromStream: false,
    openStoredFile: false,
    listStoredFiles: false,
    storeFile: false,
  }
}

function pickerBackend(): AttachmentBackend | undefined {
  if (typeof One.DocumentPicker?.getDocument !== 'function') {
    return
  }

  if (One.platform === 'web') {
    return canAttachBrowserFiles() ? 'web' : undefined
  }

  if (One.platform === 'linux') {
    return hasLinuxFiles() ? 'linux' : undefined
  }

  if (hasOneFileSystem()) {
    return 'native'
  }
}

function mediaPickerBackend(camera: boolean): AttachmentBackend | undefined {
  const method = camera
    ? One.ImagePicker?.launchCamera
    : One.ImagePicker?.launchLibrary

  if (typeof method !== 'function') {
    return
  }

  if (One.platform === 'web') {
    return canAttachBrowserFiles() ? 'web' : undefined
  }

  if (hasOneFileSystem()) {
    return 'native'
  }
}

function hasFileSystemApi() {
  return (
    typeof One.FileSystem?.Directory === 'function' &&
    typeof One.FileSystem?.File === 'function' &&
    typeof One.FileSystem?.Paths === 'function' &&
    typeof One.FileSystem?.getInfo === 'function' &&
    typeof One.FileSystem?.delete === 'function'
  )
}

function hasOneFileSystem() {
  return (
    ['ios', 'android', 'macos'].includes(One.platform) &&
    hasFileSystemApi() &&
    typeof One.FileSystem.File.prototype.open === 'function' &&
    typeof One.FileSystem.FileMode?.ReadOnly === 'string'
  )
}

function localAttachmentBackend(): 'linux' | 'native' | undefined {
  if (process.env.ONE_PLATFORM === 'linux' && hasLinuxFiles()) {
    return 'linux'
  }

  if (hasOneFileSystem()) {
    return 'native'
  }
}

function generatedAttachmentBackend(
  streamed = false,
): AttachmentBackend | undefined {
  if (canAttachBrowserFiles()) {
    return !streamed || canStoreFiles() ? 'web' : undefined
  }

  if (process.env.ONE_PLATFORM === 'linux' && hasLinuxFiles()) {
    return 'linux'
  }

  if (
    canCreateNativeAttachment() &&
    (!streamed ||
      typeof One.FileSystem.File.prototype.writableStream === 'function')
  ) {
    return 'native'
  }
}

function canCreateNativeAttachment() {
  return (
    hasOneFileSystem() &&
    typeof globalThis.crypto?.randomUUID === 'function' &&
    typeof One.FileSystem.getDirectories === 'function' &&
    typeof One.FileSystem.makeDirectory === 'function' &&
    typeof One.FileSystem.File.prototype.write === 'function'
  )
}

function canAttachBrowserFiles() {
  return (
    One.platform === 'web' &&
    typeof globalThis.document !== 'undefined' &&
    typeof URL.createObjectURL === 'function' &&
    typeof URL.revokeObjectURL === 'function'
  )
}

function linuxFilesNamespace(): string | undefined {
  if (process.env.ONE_PLATFORM !== 'linux' || !hasLinuxFiles()) {
    return
  }

  const app = One.AppInfo
  const meta = app?.meta as { onyxiaFilesNamespace?: unknown } | undefined
  const namespace = meta?.onyxiaFilesNamespace ?? app?.applicationId

  if (
    typeof namespace === 'string' &&
    /^[a-zA-Z][\w-]*(?:\.[a-zA-Z][\w-]*)+$/.test(namespace)
  ) {
    return namespace
  }
}

function canListStoredFiles() {
  return (
    process.env.ONE_PLATFORM === 'linux' ||
    typeof One.FileSystem?.readDirectory === 'function'
  )
}

function canAccessStoredFiles() {
  if (process.env.ONE_PLATFORM === 'linux') {
    return linuxFilesNamespace() !== undefined
  }

  if (One.platform !== 'web') {
    return hasOneFileSystem()
  }

  return hasFileSystemApi() && canAttachBrowserFiles() && !!browserStorage()
}

function canStoreFiles() {
  if (
    typeof globalThis.crypto?.randomUUID !== 'function' ||
    !canAccessStoredFiles()
  ) {
    return false
  }

  if (process.env.ONE_PLATFORM === 'linux') {
    return true
  }

  if (One.platform !== 'web') {
    return (
      typeof One.FileSystem.makeDirectory === 'function' &&
      typeof One.FileSystem.File.prototype.write === 'function' &&
      typeof One.FileSystem.File.prototype.writableStream === 'function'
    )
  }

  if (typeof One.FileSystem.makeDirectory !== 'function') {
    return false
  }

  const fileHandle = (
    globalThis as {
      FileSystemFileHandle?: { prototype?: { createWritable?: unknown } }
    }
  ).FileSystemFileHandle

  return typeof fileHandle?.prototype?.createWritable === 'function'
}

type StorageDirectoryHandle = {
  removeEntry(name: string): Promise<void>
  getDirectoryHandle(
    name: string,
    options?: { create: boolean },
  ): Promise<StorageDirectoryHandle>
  getFileHandle(
    name: string,
    options: { create: boolean },
  ): Promise<{
    createWritable(): Promise<SaveWriter>
    getFile(): Promise<Blob>
  }>
}

type BrowserStorage = { getDirectory(): Promise<StorageDirectoryHandle> }

function browserStorage(): BrowserStorage | undefined {
  if (One.platform !== 'web' || typeof globalThis.document === 'undefined') {
    return
  }

  const navigator = (
    globalThis as {
      navigator?: {
        storage?: { getDirectory(): Promise<StorageDirectoryHandle> }
      }
    }
  ).navigator

  if (typeof navigator?.storage?.getDirectory === 'function') {
    return navigator.storage
  }
}

function defaultSavePicker(
  extensionHint?: string,
): SaveDestinationPicker | undefined {
  if (process.env.ONE_PLATFORM === 'linux') {
    if (!process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) {
      return
    }

    const { Bun } = globalThis as {
      Bun?: { which?(name: string, options: { PATH: string }): string | null }
    }

    const command = Bun?.which?.('zenity', { PATH: process.env.PATH ?? '' })

    if (command) {
      return async (options) => {
        const { chooseLinuxSaveDestination } = await import('onyxia/files/linux-save.js')

        return chooseLinuxSaveDestination(command, options)
      }
    }

    return
  }

  if (One.platform !== 'web' || typeof globalThis.document === 'undefined') {
    return
  }

  const picker = (
    globalThis as {
      showSaveFilePicker?: (options: {
        suggestedName: string
        types?: { accept: Record<string, string[]> }[]
      }) => Promise<SaveDestination>
    }
  ).showSaveFilePicker

  if (typeof picker === 'function') {
    return ({ suggestedName, mimeType }) => {
      const type = mimeType?.split(';', 1)[0]?.trim().toLowerCase()
      const extension =
        extensionHint ?? /[^.](\.[a-z0-9+]{1,15})$/i.exec(suggestedName)?.[1]

      const types =
        type &&
        mimePattern.test(type) &&
        extension &&
        /^\.[a-z0-9+.]{0,14}[a-z0-9+]$/i.test(extension)
          ? [{ accept: { [type]: [extension] } }]
          : undefined

      return picker.call(globalThis, { suggestedName, types })
    }
  }
}

function browserDownloadDocument(): BrowserDownloadDocument | undefined {
  if (!canAttachBrowserFiles()) {
    return
  }

  return globalThis.document as unknown as BrowserDownloadDocument
}
