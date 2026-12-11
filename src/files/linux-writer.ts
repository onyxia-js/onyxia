import { link, open, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { SaveWriter } from 'onyxia/files/index.js'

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

      if (createOnly) {
        await link(stage, path)
        // The destination already points to the completed inode.
        await rm(stage, { force: true }).catch(() => {})
        return
      }

      await rename(stage, path)
    },
    async abort() {
      try {
        await handle.close()
      } catch (error) {
        try {
          await rm(stage, { force: true })
        } catch (cleanup) {
          throw new AggregateError(
            [error, cleanup],
            'Could not close or remove the Linux staging file',
          )
        }

        throw error
      }

      await rm(stage, { force: true })
    },
  }
}
