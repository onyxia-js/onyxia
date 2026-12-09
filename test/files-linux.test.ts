import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { deleteLinuxFile, linuxFile } from '../dist/files/linux-file.js'
import { linuxStoredFiles } from '../dist/files/linux-store.js'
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

test('Linux storage stages writes privately and keeps app namespaces separate', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-linux-store-'))
  const original = process.env.XDG_DATA_HOME

  process.env.XDG_DATA_HOME = root
  try {
    const first = linuxStoredFiles('com.example.first')
    const second = linuxStoredFiles('com.example.second')
    const id = '00000000-0000-0000-0000-000000000001'
    const target = first.file(id)
    const writer = await target.createWritable()

    await writer.write(new Uint8Array([1, 2]))
    expect((await first.getInfo(target.uri)).exists).toBe(false)
    await writer.write(new Uint8Array([3]))
    await writer.close()
    expect(await Bun.file(new URL(target.uri)).bytes()).toEqual(
      new Uint8Array([1, 2, 3]),
    )

    expect((await second.getInfo(second.file(id).uri)).exists).toBe(false)

    const discarded = first.file('00000000-0000-0000-0000-000000000002')
    const partial = await discarded.createWritable()

    await partial.write(new Uint8Array([4]))
    await partial.abort()
    expect(await first.readDirectory?.(first.directory.uri)).toEqual([
      { name: id, uri: target.uri, isDirectory: false },
    ])
  } finally {
    if (original === undefined) {
      delete process.env.XDG_DATA_HOME
    } else {
      process.env.XDG_DATA_HOME = original
    }

    await rm(root, { recursive: true, force: true })
  }
})
