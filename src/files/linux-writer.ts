import { open, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { SaveWriter } from './index.ts'

export async function createLinuxFileWriter(
  path: string,
  mode?: number,
): Promise<SaveWriter> {
  const stage = join(dirname(path), `.${crypto.randomUUID()}.stage`)
  const handle = await open(stage, 'wx', 0o600)

  return {
    write: (bytes) => handle.writeFile(bytes),
    async close() {
      if (mode !== undefined) {
        await handle.chmod(mode)
      }

      await handle.close()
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
