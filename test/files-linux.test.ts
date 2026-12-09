import { expect, test } from 'bun:test'
import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises'

import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  attachLocalFiles,
  getFileCapabilities,
  openLocalAttachment,
  readBytes,
  readRange,
  release,
  releaseAll,
  saveAs,
} from 'onyxia/files'

import { deleteLinuxFile, linuxFile } from '../dist/files/linux-file.js'
import { releaseLinuxPickerFile } from '../dist/files/linux-picker-cleanup.js'
import { chooseLinuxSaveDestination } from '../dist/files/linux-save.js'
import { createLinuxFileWriter } from '../dist/files/linux-writer.js'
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

test('Linux picker release removes only empty One picker cache directories', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-picker-cleanup-'))
  const original = process.env.XDG_CACHE_HOME

  process.env.XDG_CACHE_HOME = root
  try {
    const cache = join(root, 'com.example.app', 'documents')
    const emptyPick = join(cache, 'pick-aB123c')
    const sharedPick = join(cache, 'pick-dE456f')
    const callerDirectory = join(root, 'other', 'pick-gH789i')

    for (const directory of [emptyPick, sharedPick, callerDirectory]) {
      await mkdir(directory, { recursive: true })
      await writeFile(join(directory, 'picked.txt'), 'picked')
    }

    await writeFile(join(sharedPick, 'other.txt'), 'keep')
    for (const directory of [
      emptyPick,
      emptyPick,
      sharedPick,
      callerDirectory,
    ]) {
      await releaseLinuxPickerFile(
        pathToFileURL(join(directory, 'picked.txt')).href,
      )
    }

    expect(await readdir(cache)).toEqual(['pick-dE456f'])
    expect(await readdir(sharedPick)).toEqual(['other.txt'])
    expect(await readdir(callerDirectory)).toEqual([])
  } finally {
    if (original === undefined) {
      delete process.env.XDG_CACHE_HOME
    } else {
      process.env.XDG_CACHE_HOME = original
    }

    await rm(root, { recursive: true, force: true })
  }
})

test('Linux opens caller-owned files without deleting their contents on release', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-linux-local-'))
  const originalPlatform = process.env.ONE_PLATFORM
  const path = join(root, 'report # draft.txt')
  const uri = pathToFileURL(path).href
  const bytes = Uint8Array.of(1, 2, 3)

  process.env.ONE_PLATFORM = 'linux'
  try {
    await writeFile(path, bytes)

    const result = await openLocalAttachment(uri)

    if (result.status !== 'opened') {
      throw new Error('Expected a local attachment')
    }

    const { attachment } = result

    try {
      expect(attachment.name).toBe('report # draft.txt')
      expect(await readBytes(attachment, { maxBytes: 3 })).toEqual(bytes)
      expect(await readRange(attachment, 1, { maxBytes: 4 })).toEqual(
        Uint8Array.of(2, 3),
      )
    } finally {
      await release(attachment)
    }

    expect(await Bun.file(path).bytes()).toEqual(bytes)

    for (const malformed of [
      `${uri} `,
      uri.replace('draft', 'dra\tft'),
      uri.replace('draft', 'dra%2Fft'),
    ]) {
      await expect(openLocalAttachment(malformed)).rejects.toHaveProperty(
        'code',
        'E_ONYXIA_FILE_INVALID_LOCAL_URI',
      )
    }

    const escapedPath = join(root, 'report \\ draft.txt ')

    await Bun.write(escapedPath, Uint8Array.of(4))

    const escaped = await openLocalAttachment(pathToFileURL(escapedPath).href)

    if (escaped.status !== 'opened') {
      throw new Error('Expected an attachment with an escaped path')
    }

    try {
      expect(escaped.attachment.name).toBe('report \\ draft.txt ')
      expect(await readBytes(escaped.attachment, { maxBytes: 1 })).toEqual(
        Uint8Array.of(4),
      )
    } finally {
      await release(escaped.attachment)
    }

    const files = [
      { uri, mimeType: 'text/plain' },
      { uri, name: 'second.txt', mimeType: 'text/plain' },
    ]

    expect(await attachLocalFiles(files, { maxTotalBytes: 5 })).toEqual({
      status: 'rejected',
      reason: 'total-too-large',
    })

    expect(
      await attachLocalFiles([files[0], { uri: pathToFileURL(root).href }]),
    ).toEqual({
      status: 'missing',
      index: 1,
    })

    const pendingBatch = attachLocalFiles(files, {
      allowedExtensions: ['txt'],
      allowedMimeTypes: ['text/plain'],
      maxTotalBytes: 6,
    })

    files[1].uri = pathToFileURL(root).href
    files[1].name = 'changed.txt'
    files.push({ uri, name: 'added.txt', mimeType: 'text/plain' })

    const batch = await pendingBatch

    if (batch.status !== 'attached') {
      throw new Error('Expected a batch of local attachments')
    }

    try {
      expect(batch.attachments.map((file) => file.name)).toEqual([
        'report # draft.txt',
        'second.txt',
      ])

      expect(await readBytes(batch.attachments[1], { maxBytes: 3 })).toEqual(
        bytes,
      )
    } finally {
      await releaseAll(batch.attachments)
    }

    expect(await Bun.file(path).bytes()).toEqual(bytes)

    // Following the link fails with ELOOP after the lookup has started.
    const loop = join(root, 'loop')

    await symlink(loop, loop)

    const controller = new AbortController()
    const opening = openLocalAttachment(pathToFileURL(loop).href, {
      signal: controller.signal,
    })

    controller.abort()
    await expect(opening).rejects.toMatchObject({
      name: 'AbortError',
      code: 'E_ONYXIA_FILE_ABORTED',
    })
  } finally {
    if (originalPlatform === undefined) {
      delete process.env.ONE_PLATFORM
    } else {
      process.env.ONE_PLATFORM = originalPlatform
    }

    await rm(root, { recursive: true, force: true })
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
    const controller = new AbortController()
    const partial = await discarded.createWritable(controller.signal)

    await partial.write(new Uint8Array([4]))
    controller.abort()
    await expect(partial.close()).rejects.toMatchObject({
      name: 'AbortError',
      code: 'E_ONYXIA_FILE_ABORTED',
    })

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

test('Linux app-private storage refuses a symbolic link in place of its directory', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-linux-store-link-'))
  const original = process.env.XDG_DATA_HOME

  process.env.XDG_DATA_HOME = root
  try {
    const namespace = 'com.example.links'
    const backend = linuxStoredFiles(namespace)
    const outside = join(root, 'outside')
    const id = '00000000-0000-0000-0000-000000000001'
    const file = backend.file(id)

    await mkdir(join(root, namespace))
    await mkdir(outside)
    await writeFile(join(outside, id), 'outside bytes')
    await symlink(outside, new URL(backend.directory.uri))

    await expect(backend.getInfo(file.uri)).rejects.toThrow(
      'must be a directory',
    )

    await expect(
      backend.readDirectory?.(backend.directory.uri),
    ).rejects.toThrow('must be a directory')

    await expect(backend.delete(file.uri)).rejects.toThrow(
      'must be a directory',
    )

    await expect(file.createWritable()).rejects.toThrow('must be a directory')
    expect(await Bun.file(join(outside, id)).text()).toBe('outside bytes')
    expect(await readdir(outside)).toEqual([id])
  } finally {
    if (original === undefined) {
      delete process.env.XDG_DATA_HOME
    } else {
      process.env.XDG_DATA_HOME = original
    }

    await rm(root, { recursive: true, force: true })
  }
})

test('Linux Save as stages output and distinguishes dismissal from dialog failure', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-linux-save-'))
  const command = join(root, 'zenity')

  try {
    await writeFile(
      command,
      `#!/bin/sh
case "$4" in
  --filename=cancel.txt) echo 'GTK diagnostic' >&2; exit "$ZENITY_CANCEL" ;;
  --filename=closed.txt) exit "$ZENITY_ESC" ;;
  --filename=failed.txt) echo 'No display' >&2; exit 1 ;;
  --filename=invalid.txt) printf 'relative\\n'; exit 0 ;;
  --filename=abort.txt) exec sleep 30 ;;
  --filename=--report.txt) printf '%s/report draft.txt\\n' "${root}" ;;
  *) exit 2 ;;
esac
`,
      { mode: 0o700 },
    )

    const path = join(root, 'report draft.txt')
    const options = { suggestedName: '--report.txt' }

    await writeFile(path, 'original')
    await chmod(path, 0o640)

    const output = await chooseLinuxSaveDestination(command, options)

    if (typeof output === 'string') {
      throw new Error(output)
    }

    const abandoned = await output.createWritable()

    await abandoned.write(new TextEncoder().encode('partial'))
    expect(await Bun.file(path).text()).toBe('original')
    await abandoned.abort()
    expect(await Bun.file(path).text()).toBe('original')

    const writer = await output.createWritable()

    await writer.write(new TextEncoder().encode('new'))
    await writer.close()
    expect(await Bun.file(path).text()).toBe('new')
    expect((await stat(path)).mode & 0o777).toBe(0o640)
    expect((await readdir(root)).sort()).toEqual(['report draft.txt', 'zenity'])
    expect(
      await chooseLinuxSaveDestination(command, {
        suggestedName: 'cancel.txt',
      }),
    ).toBe('cancelled')

    expect(
      await chooseLinuxSaveDestination(command, {
        suggestedName: 'closed.txt',
      }),
    ).toBe('cancelled')

    await expect(
      chooseLinuxSaveDestination(command, { suggestedName: 'failed.txt' }),
    ).rejects.toThrow('No display')

    await expect(
      chooseLinuxSaveDestination(command, { suggestedName: 'invalid.txt' }),
    ).rejects.toThrow('did not return a local file path')

    for (const existing of [true, false]) {
      if (!existing) {
        await rm(path)
      }

      const chosen = await chooseLinuxSaveDestination(command, options)

      if (typeof chosen === 'string') {
        throw new Error(chosen)
      }

      const pending = await chosen.createWritable()

      await pending.write(new Uint8Array([1, 2, 3]))
      await writeFile(path, existing ? 'edited elsewhere' : 'created elsewhere')
      await expect(pending.close()).rejects.toThrow('destination changed')

      await pending.abort()
      expect(await Bun.file(path).text()).toBe(
        existing ? 'edited elsewhere' : 'created elsewhere',
      )
    }

    const publishController = new AbortController()
    const chosen = await chooseLinuxSaveDestination(command, {
      ...options,
      signal: publishController.signal,
    })

    if (typeof chosen === 'string') {
      throw new Error(chosen)
    }

    const staged = await chosen.createWritable()

    await staged.write(new Uint8Array([1, 2, 3]))
    publishController.abort()
    await expect(staged.close()).rejects.toMatchObject({
      name: 'AbortError',
      code: 'E_ONYXIA_FILE_ABORTED',
    })

    await staged.abort()
    expect(await Bun.file(path).text()).toBe('created elsewhere')

    await writeFile(path, 'new')
    expect((await readdir(root)).sort()).toEqual(['report draft.txt', 'zenity'])

    const link = join(root, 'symlink.txt')
    const linkCommand = join(root, 'link-chooser')

    await symlink(path, link)
    await writeFile(linkCommand, `#!/bin/sh\nprintf '%s\\n' "${link}"\n`, {
      mode: 0o700,
    })

    await expect(
      chooseLinuxSaveDestination(linkCommand, options),
    ).rejects.toThrow('not a regular file')

    expect(await Bun.file(link).text()).toBe('new')
    expect(await Bun.file(path).text()).toBe('new')

    const controller = new AbortController()
    const pending = chooseLinuxSaveDestination(command, {
      suggestedName: 'abort.txt',
      signal: controller.signal,
    })

    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('Linux new destinations preserve files created at the commit boundary', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-linux-exclusive-save-'))
  const path = join(root, 'new.txt')
  const bytes = new TextEncoder().encode('completed')

  try {
    const first = await createLinuxFileWriter(path, { createOnly: true })

    await first.write(bytes)
    expect(await Bun.file(path).exists()).toBe(false)
    await first.close()
    expect(await Bun.file(path).text()).toBe('completed')
    expect(await readdir(root)).toEqual(['new.txt'])
    await rm(path)

    const racing = await createLinuxFileWriter(path, {
      createOnly: true,
      beforeCommit: () => writeFile(path, 'created by another writer'),
    })

    try {
      await racing.write(bytes)
      await expect(racing.close()).rejects.toHaveProperty('code', 'EEXIST')
    } finally {
      await racing.abort()
    }

    expect(await Bun.file(path).text()).toBe('created by another writer')
    expect(await readdir(root)).toEqual(['new.txt'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('Linux Save As resolves Zenity against the current PATH', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-linux-save-path-'))
  const original = {
    ONE_PLATFORM: process.env.ONE_PLATFORM,
    DISPLAY: process.env.DISPLAY,
    PATH: process.env.PATH,
  }

  const destination = join(root, 'export.txt')
  const bytes = Uint8Array.of(1, 2)

  try {
    await writeFile(
      join(root, 'zenity'),
      `#!/bin/sh\nprintf '%s\\n' "${destination}"\n`,
      { mode: 0o700 },
    )

    process.env.ONE_PLATFORM = 'linux'
    process.env.DISPLAY = ':90'
    process.env.PATH = root

    expect(getFileCapabilities().saveAs).toBe(true)
    expect(await saveAs('export.txt', bytes)).toBe('saved')
    expect(await Bun.file(destination).bytes()).toEqual(bytes)

    process.env.PATH = join(root, 'missing')
    expect(getFileCapabilities().saveAs).toBe(false)
    expect(await saveAs('export.txt', bytes)).toBe('unsupported')
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) {
        delete process.env[key]
      } else {
        process.env[key] = value
      }
    }

    await rm(root, { recursive: true, force: true })
  }
})
