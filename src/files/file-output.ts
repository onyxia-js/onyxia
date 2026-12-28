import type { One } from 'one'
import type { SaveWriter } from 'onyxia/files/index.js'
import { checkSaveAbort, checkAbort, fileError, fileErrorShape } from 'onyxia/files/file-error.js'

type DestinationErrorCode = 'E_ONYXIA_FILE_SAVE_FAILED' | 'E_ONYXIA_FILE_STORE_FAILED'

export async function openFileOutput(
  open: () => Promise<SaveWriter>,
  { code, signal }: { code?: DestinationErrorCode; signal?: AbortSignal } = {},
): Promise<SaveWriter> {
  const writer = await destinationOperation(open, code).catch((error: unknown) => {
    if (code === 'E_ONYXIA_FILE_STORE_FAILED') {
      checkAbort(signal, 'File storage aborted')
    } else {
      checkSaveAbort(signal)
    }

    throw error
  })

  return {
    write: (bytes) => destinationOperation(() => writer.write(bytes), code),
    close: () => destinationOperation(() => writer.close(), code),
    abort: () => writer.abort(),
  }
}

export async function destinationOperation<T>(
  operation: () => Promise<T>,
  code: DestinationErrorCode = 'E_ONYXIA_FILE_SAVE_FAILED',
): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    if (fileErrorShape.allows(error)) {
      throw error
    }

    const message =
      code === 'E_ONYXIA_FILE_STORE_FAILED' ? 'Could not store file' : 'Could not save file'

    throw fileError(code, message, {
      cause: error,
    })
  }
}

export async function discardFailedOutput(output: SaveWriter, failure: unknown): Promise<never> {
  try {
    await output.abort()
  } catch (cleanup) {
    throw new AggregateError([failure, cleanup], 'Could not write or discard the file output')
  }

  throw failure
}

export async function openNativeOutput(
  file: InstanceType<typeof One.FileSystem.File>,
): Promise<SaveWriter> {
  // A native stream may never create the file when the input is empty.
  await file.write(new Uint8Array())
  return file.writableStream().getWriter()
}
