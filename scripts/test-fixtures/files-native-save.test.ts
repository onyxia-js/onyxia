import { expect, mock, test } from 'bun:test'
import * as one from 'one'

const host = { ...one.One, platform: 'ios' }
const events: string[] = []

mock.module('one', () => ({ ...one, One: host }))
mock.module('../../dist/files/platform-save.js', () => ({
  async nativeSaveAs(name: string, buffer: ArrayBuffer, _signal?: AbortSignal, mimeType?: string) {
    events.push(`bytes:${name}:${mimeType}:${new Uint8Array(buffer).join(',')}`)
    return 'saved'
  },
  async saveStagedCopy(name: string, uri: string, _signal?: AbortSignal, mimeType?: string) {
    events.push(`export:${name}:${mimeType}:${uri}`)
    return 'saved'
  },
}))

mock.module('../../dist/files/staged-file.js', () => ({
  async withStagedFile(
    _name: string,
    _signal: AbortSignal,
    use: (file: unknown) => Promise<unknown>,
  ) {
    events.push('stage')
    try {
      return await use({
        uri: 'temporary',
        async write() {},
        writableStream: () =>
          new WritableStream({
            write(bytes: Uint8Array) {
              events.push(`write:${bytes.join(',')}`)
            },
            close() {
              events.push('close')
            },
            abort() {
              events.push('abort')
            },
          }),
      })
    } finally {
      events.push('cleanup')
    }
  },
}))

const { getFileCapabilities, saveAs, saveStreamAs } = await import('../../dist/files/index.js')

for (const platform of ['ios', 'macos', 'android']) {
  test(`${platform} resolves native bytes, staged streams and explicit picker overrides`, async () => {
    host.platform = platform
    events.length = 0

    const bytes = Uint8Array.of(1, 2, 3)

    expect(getFileCapabilities().saveAs).toBe(true)
    expect(await saveAs('bytes.txt', bytes.subarray(1), { mimeType: 'text/plain' })).toBe('saved')
    expect(
      await saveStreamAs('stream.txt', new Blob([bytes]).stream(), {
        maxBytes: 3,
        mimeType: 'text/plain',
      }),
    ).toBe('saved')

    expect(
      await saveStreamAs('override.txt', new Blob([bytes]).stream(), {
        maxBytes: 3,
        destinationPicker: async () => 'cancelled',
      }),
    ).toBe('cancelled')

    expect(events).toEqual([
      'bytes:bytes.txt:text/plain:2,3',
      'stage',
      'write:1,2,3',
      'close',
      'export:stream.txt:text/plain:temporary',
      'cleanup',
    ])
  })
}

test('a missing default leaves the stream untouched and still permits a custom picker', async () => {
  host.platform = 'windows'

  const input = new Blob(['ok']).stream()

  expect(getFileCapabilities().saveAs).toBe(false)
  expect(await saveStreamAs('example.txt', input, { maxBytes: 2 })).toBe('unsupported')
  expect(
    await saveStreamAs('example.txt', input, {
      maxBytes: 2,
      destinationPicker: async () => 'cancelled',
    }),
  ).toBe('cancelled')

  expect(await new Response(input).text()).toBe('ok')
})
