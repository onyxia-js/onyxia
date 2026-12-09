import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function createLinuxTemporaryFile(name: string) {
  const directory = await mkdtemp(join(tmpdir(), 'onyxia-file-attachment-'))
  const path = join(directory, name)

  return {
    file: {
      uri: pathToFileURL(path).href,
      write: (bytes: Uint8Array) =>
        writeFile(path, bytes, { flag: 'wx', mode: 0o600 }),
    },
    dispose: () => rm(directory, { recursive: true, force: true }),
  }
}
