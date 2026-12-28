import { expect, mock, test } from 'bun:test'

const save = mock(async (_id: string, _name: string, _uri: string, _mime: string) => true)
const cancel = mock(async (_id: string) => {})

mock.module('../dist/files/native/android/DocumentExport.kt', () => ({
  DocumentExport: { save, cancel },
}))

const { saveStagedCopy } = await import('../dist/files/platform-save.android.js')

test('Android forwards the staged URI and media type and distinguishes dismissal from failure', async () => {
  expect(
    await saveStagedCopy('note.txt', 'file:///note.txt', undefined, 'text/plain; charset=utf-8'),
  ).toBe('saved')

  expect(save.mock.calls[0].slice(1)).toEqual(['note.txt', 'file:///note.txt', 'text/plain'])
  save.mockResolvedValueOnce(false)
  expect(await saveStagedCopy('note.txt', 'file:///note.txt')).toBe('cancelled')

  const failure = new Error('provider failed')

  save.mockRejectedValueOnce(failure)
  await expect(saveStagedCopy('note.txt', 'file:///note.txt')).rejects.toBe(failure)
})

test('Android abort targets only the open export and preserves the abort reason', async () => {
  const pending = Promise.withResolvers<boolean>()

  save.mockImplementationOnce(() => pending.promise)

  const controller = new AbortController()
  const result = saveStagedCopy('note.txt', 'file:///note.txt', controller.signal)

  controller.abort('left editor')
  expect(cancel).toHaveBeenCalledWith(save.mock.calls.at(-1)?.[0])
  pending.reject(new Error('interrupted'))
  await expect(result).rejects.toMatchObject({ name: 'AbortError', cause: 'left editor' })
})
