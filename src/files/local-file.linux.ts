import { localFileInfo as sharedLocalFileInfo } from './local-file-shared.js'

export async function localFileInfo(
  url: URL,
  linux: boolean,
): Promise<{ exists: boolean; size?: number }> {
  if (!linux) {
    return sharedLocalFileInfo(url, linux)
  }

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
