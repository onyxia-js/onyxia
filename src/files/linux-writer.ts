import { link, open, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { SaveWriter } from './index.ts'

export async function createLinuxFileWriter(
  path: string,
  {
    mode,
    beforeCommit,
    createOnly,
  }: {
    mode?: number
    beforeCommit?(): Promise<void>
    createOnly?: boolean
  } = {},
): Promise<SaveWriter> {
  const stage = join(dirname(path), `.${crypto.randomUUID()}.stage`)
  const handle = await open(stage, 'wx', 0o600)

  return {
    write: (bytes) => handle.writeFile(bytes),
    async close() {
      if (mode !== undefined) {
        await handle.chmod(mode)
      }

      // Surface delayed write errors before the destination points to the staged file.
      await handle.sync()
      await handle.close()
      await beforeCommit?.()

      if (createOnly && (await publishNewFile(stage, path))) {
        return
      }

      if (createOnly) {
        await beforeCommit?.()
      }

      await rename(stage, path)
    },
    async abort() {
      try {
        await handle.close()
      } finally {
        await rm(stage, { force: true })
      }
    },
  }
}

async function publishNewFile(stage: string, path: string): Promise<boolean> {
  try {
    await link(stage, path)
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      (error.code === 'EPERM' ||
        error.code === 'EOPNOTSUPP' ||
        error.code === 'ENOTSUP' ||
        error.code === 'ENOSYS')
    ) {
      return false
    }

    throw error
  }

  // The destination already points to the completed inode.
  await rm(stage, { force: true }).catch(() => {})
  return true
}
