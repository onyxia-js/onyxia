import { rmdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deleteLinuxFile } from 'onyxia/files/linux-file.js'

export async function releaseLinuxPickerFile(uri: string) {
  await deleteLinuxFile(uri)

  const cache = resolve(process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'))
  const parent = dirname(fileURLToPath(uri))
  const [appId, documents, pickDirectory, ...rest] = relative(
    cache,
    parent,
  ).split(sep)

  if (
    rest.length > 0 ||
    !/^[a-z][\w-]*(?:\.[a-z][\w-]*)+$/i.test(appId) ||
    documents !== 'documents' ||
    !/^pick-[a-z0-9]{6}$/i.test(pickDirectory)
  ) {
    return
  }

  try {
    await rmdir(parent)
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !('code' in error) ||
      (error.code !== 'ENOENT' && error.code !== 'ENOTEMPTY')
    ) {
      throw error
    }
  }
}
