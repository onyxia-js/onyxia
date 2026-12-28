import { DocumentExport } from './native/android/DocumentExport.kt'
import { checkSaveAbort } from 'onyxia/files/file-error.js'
import { withStagedFile } from 'onyxia/files/staged-file.js'

export async function saveStagedCopy(
  name: string,
  uri: string,
  signal?: AbortSignal,
  mimeType?: string,
): Promise<'saved' | 'cancelled'> {
  checkSaveAbort(signal)

  const id = crypto.randomUUID()
  const abort = () => {
    void DocumentExport.cancel(id).catch(() => {})
  }

  signal?.addEventListener('abort', abort, { once: true })
  try {
    if (
      await DocumentExport.save(
        id,
        name,
        uri,
        mimeType?.split(';')[0].trim() || 'application/octet-stream',
      )
    ) {
      return 'saved'
    }

    checkSaveAbort(signal)
    return 'cancelled'
  } catch (cause) {
    checkSaveAbort(signal)
    throw cause
  } finally {
    signal?.removeEventListener('abort', abort)
  }
}

export function nativeSaveAs(
  name: string,
  bytes: ArrayBuffer,
  signal?: AbortSignal,
  mimeType?: string,
) {
  return withStagedFile(name, signal, async (source) => {
    await source.write(new Uint8Array(bytes))
    return saveStagedCopy(name, source.uri, signal, mimeType)
  })
}
