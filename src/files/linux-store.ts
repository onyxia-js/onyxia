import { type } from 'arktype'
import { lstat, mkdir, readdir, rm } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkSaveAbort } from 'onyxia/files/file-error.js'
import { createLinuxFileWriter } from 'onyxia/files/linux-writer.js'
import type { StoredBackend } from 'onyxia/files/stored-backend.js'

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
      const createWritable = async (signal?: AbortSignal, onOutputAttempt?: () => void) => {
        const writer = await createLinuxStoredWriter(directory, path, signal)

        onOutputAttempt?.()
        return writer
      }

      return {
        name: id,
        uri: pathToFileURL(path).href,
        createWritable,
      }
    },
    async getInfo(target) {
      try {
        await assertStoredDirectory(directory)

        const info = await lstat(new URL(target))

        return {
          exists: info.isDirectory() || info.isFile(),
          isDirectory: info.isDirectory(),
          size: info.size,
        }
      } catch (error) {
        if (!isMissingFile(error)) {
          throw error
        }

        return { exists: false, isDirectory: false }
      }
    },
    async readDirectory(uri) {
      await assertStoredDirectory(directory)

      const entries = await readdir(new URL(uri), { withFileTypes: true })

      return entries
        .filter((entry) => entry.isFile())
        .map((entry) => ({
          name: entry.name,
          uri: pathToFileURL(join(directory, entry.name)).href,
          isDirectory: false,
        }))
    },
    async delete(uri) {
      try {
        await assertStoredDirectory(directory)
        await rm(new URL(uri), { force: true })
      } catch (error) {
        if (!isMissingFile(error)) {
          throw error
        }
      }
    },
  }
}

const missingFile = type.instanceOf(Error).and({ code: "'ENOENT'" })

function isMissingFile(error: unknown) {
  return missingFile.allows(error)
}

async function assertStoredDirectory(path: string) {
  if (!(await lstat(path)).isDirectory()) {
    throw new Error('The Linux app-private storage path must be a directory')
  }
}

async function createLinuxStoredWriter(directory: string, path: string, signal?: AbortSignal) {
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await assertStoredDirectory(directory)

  return createLinuxFileWriter(path, {
    async beforeCommit() {
      checkSaveAbort(signal)
      await assertStoredDirectory(directory)
      checkSaveAbort(signal)
    },
  })
}
