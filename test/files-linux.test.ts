import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { deleteLinuxFile, linuxFile } from '../dist/files/linux-file.js'
import { createLinuxTemporaryFile } from '../dist/files/linux-temporary-file.js'

test('Linux attachment intake streams a local cache copy and tolerates an evicted copy', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onyxia-files-'))

  try {
    const path = join(directory, 'temporary copy.txt')
    const uri = pathToFileURL(path).href

    await Bun.write(path, 'fixture')

    const response = new Response(linuxFile(uri).stream())

    expect(await response.text()).toBe('fixture')
    await deleteLinuxFile(uri)
    await deleteLinuxFile(uri)
    expect(await Bun.file(path).exists()).toBe(false)
    expect(() => linuxFile('https://example.invalid/attachment')).toThrow(
      'Expected a local Linux picker file',
    )
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

test('Linux generated attachments use isolated temporary files and clean up after eviction', async () => {
  const name = 'report + draft.txt'
  const first = await createLinuxTemporaryFile(name)
  const second = await createLinuxTemporaryFile(name)

  try {
    expect(first.file.uri).not.toBe(second.file.uri)
    await first.file.write(new Uint8Array([1, 2]))

    const writer = await second.file.createWritable()

    await writer.write(new Uint8Array([3]))
    await writer.write(new Uint8Array([4]))
    await writer.close()
    await first.dispose()
    await first.dispose()
    expect(await Bun.file(new URL(first.file.uri)).exists()).toBe(false)
    expect(await Bun.file(new URL(second.file.uri)).bytes()).toEqual(
      new Uint8Array([3, 4]),
    )
  } finally {
    await Promise.all([first.dispose(), second.dispose()])
  }
})
