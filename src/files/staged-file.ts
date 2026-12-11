import { One } from 'one'
import { checkSaveAbort, fileError } from 'onyxia/files/file-error.js'

type TemporaryFile = InstanceType<typeof One.FileSystem.File>

export async function createTemporaryFile(
  name: string,
  purpose: 'attachment' | 'export',
): Promise<{ file: TemporaryFile; dispose(): Promise<void> }> {
  const {
    Directory,
    File,
    getDirectories,
    getInfo,
    makeDirectory,
    delete: remove,
  } = One.FileSystem

  const temporary = new Directory(
    getDirectories().temporary,
    `onyxia-file-${purpose}-${crypto.randomUUID()}`,
  )

  const file = new File(
    `${temporary.uri.replace(/\/$/, '')}/${encodeURIComponent(name)}`,
  )

  await makeDirectory(temporary.uri)

  return {
    file,
    async dispose() {
      if ((await getInfo(temporary.uri)).exists) {
        await remove(temporary.uri)
      }
    },
  }
}

export async function withStagedFile<T>(
  name: string,
  signal: AbortSignal | undefined,
  use: (file: TemporaryFile) => Promise<T>,
): Promise<T> {
  checkSaveAbort(signal)

  const { file, dispose } = await createTemporaryFile(name, 'export').catch(
    (cause: unknown) => {
      checkSaveAbort(signal)
      throw fileError(
        'E_ONYXIA_FILE_SAVE_FAILED',
        'Could not create a temporary file for export',
        { cause },
      )
    },
  )

  let result: T

  try {
    checkSaveAbort(signal)
    result = await use(file)
  } catch (error) {
    try {
      await dispose()
    } catch (cleanup) {
      throw new AggregateError(
        [error, cleanup],
        'Could not export or clean up the staged file',
      )
    }

    throw error
  }

  // Temporary cleanup must not turn a committed external export into a retry.
  await dispose().catch(() => {})
  return result
}
