import { type } from 'arktype'
import type { FileError, FileErrorCode } from 'onyxia/files/index.js'

const codes: Record<FileErrorCode, true> = {
  E_ONYXIA_FILE_ABORTED: true,
  E_ONYXIA_FILE_BUSY: true,
  E_ONYXIA_FILE_INVALID_ATTACHMENT: true,
  E_ONYXIA_FILE_INVALID_EXTENSION: true,
  E_ONYXIA_FILE_INVALID_LIMIT: true,
  E_ONYXIA_FILE_INVALID_LOCAL_URI: true,
  E_ONYXIA_FILE_INVALID_MIME_TYPE: true,
  E_ONYXIA_FILE_INVALID_NAME: true,
  E_ONYXIA_FILE_INVALID_STORED_URI: true,
  E_ONYXIA_FILE_PICK_FAILED: true,
  E_ONYXIA_FILE_READ_FAILED: true,
  E_ONYXIA_FILE_RELEASED: true,
  E_ONYXIA_FILE_SAVE_FAILED: true,
  E_ONYXIA_FILE_STORE_FAILED: true,
  E_ONYXIA_FILE_TOO_LARGE: true,
}

export const fileErrorShape = type
  .instanceOf(Error)
  .and({ code: 'string' })
  .narrow((error): error is FileError => Object.hasOwn(codes, error.code))

export function fileError(code: FileErrorCode, message: string, options?: ErrorOptions): FileError {
  const ErrorClass =
    code === 'E_ONYXIA_FILE_TOO_LARGE' || code === 'E_ONYXIA_FILE_INVALID_LIMIT'
      ? RangeError
      : code === 'E_ONYXIA_FILE_INVALID_MIME_TYPE'
        ? TypeError
        : Error

  const error = new ErrorClass(message, options)

  if (code === 'E_ONYXIA_FILE_ABORTED') {
    error.name = 'AbortError'
  }

  return Object.assign(error, { code })
}

export function fileAbortError(signal: AbortSignal, message: string) {
  return fileError('E_ONYXIA_FILE_ABORTED', message, { cause: signal.reason })
}

export const abortError = type({ name: "'AbortError'" }).narrow(
  (value) => typeof value === 'object',
)

export function checkAbort(signal?: AbortSignal, message = 'Attachment read aborted') {
  if (signal?.aborted) {
    throw fileAbortError(signal, message)
  }
}

export function checkSaveAbort(signal?: AbortSignal): void {
  checkAbort(signal, 'File save aborted')
}
