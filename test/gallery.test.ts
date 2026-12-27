import { expect, test } from 'bun:test'
import { gallery, playGalleryEntry } from 'onyxia/gallery'

test('recording excludes startup and stops on a missing interaction', async () => {
  const [entry] = gallery('reader', {
    retry: {
      title: 'Retry',
      open: '/',
      kind: 'video',
      fixture: 'offline',
      command: 'focus',
      ready: { button: 'Retry' },
      play: [{ tap: { button: 'Retry' } }, { wait: { text: 'Loaded' } }],
    },
  })

  const calls: unknown[] = []
  const push = async (...args: unknown[]) => {
    calls.push(...args)
  }

  await expect(
    playGalleryEntry(entry!, {
      open: push,
      command: push,
      wait: push,
      settle: () => push('settled'),
      record: () => push('record'),
      tap: async () => {
        throw new Error('missing')
      },
    }),
  ).rejects.toThrow('missing')

  expect(calls).toEqual(['/', 'offline', 'focus', { button: 'Retry' }, 'settled', 'record'])
})

test('rejects unsafe capture paths and remote routes', () => {
  const entry = { title: 'Home', kind: 'shot', open: '/' } as const

  expect(() => gallery('home', { '../file': entry })).toThrow()
  expect(() => gallery('home', { page: { ...entry, open: '//another.app' } })).toThrow()
})
