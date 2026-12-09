import { lstat, mkdir, open, readdir, rename, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { SaveWriter } from './index.ts'
import type { StoredBackend } from './stored-backend.ts'

export function linuxStoredFiles(namespace: string): StoredBackend {
  const xdg = process.env.XDG_DATA_HOME
  const base = xdg && isAbsolute(xdg) ? xdg : join(homedir(), '.local/share')
  const directory = join(base, namespace, 'onyxia-files')
  const uri = pathToFileURL(directory).href

  return {
    directory: { uri },
    kind: 'linux',
    file(id) {
      const path = join(directory, id)
      const createWritable = () => createLinuxStoredWriter(directory, path)

      return {
        name: id,
        uri: pathToFileURL(path).href,
        createWritable,
        async write(bytes) {
          const writer = await createWritable()

          try {
            await writer.write(bytes)
            await writer.close()
          } catch (error) {
            await writer.abort().catch(() => {})
            throw error
          }
        },
      }
    },
    async getInfo(uri) {
      try {
        const info = await lstat(new URL(uri))

        return {
          exists: info.isDirectory() || info.isFile(),
          isDirectory: info.isDirectory(),
          size: info.size,
        }
      } catch (error) {
        if (
          !(error instanceof Error) ||
          !('code' in error) ||
          error.code !== 'ENOENT'
        ) {
          throw error
        }

        return { exists: false, isDirectory: false }
      }
    },
    async readDirectory(uri) {
      const entries = await readdir(new URL(uri), { withFileTypes: true })

      return entries
        .filter((entry) => entry.isFile())
        .map((entry) => ({
          name: entry.name,
          uri: pathToFileURL(join(directory, entry.name)).href,
          isDirectory: false,
        }))
    },
    delete: (uri) => rm(new URL(uri), { force: true }),
  }
}

async function createLinuxStoredWriter(
  directory: string,
  path: string,
): Promise<SaveWriter> {
  await mkdir(directory, { recursive: true, mode: 0o700 })

  const stage = join(directory, `.${crypto.randomUUID()}.stage`)
  const handle = await open(stage, 'wx', 0o600)

  return {
    write: (bytes) => handle.writeFile(bytes),
    async close() {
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
