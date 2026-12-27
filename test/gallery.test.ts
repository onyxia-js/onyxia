import { expect, test } from 'bun:test'
import { gallery } from 'onyxia/gallery'

test('recipes describe agent interactions and retain only the app scenario ID', () => {
  const scenario = {
    id: 'feed.failed',
    setup() {
      throw Error('app only')
    },
  }

  const play = [{ tap: { button: 'Retry' } }, { wait: { text: 'Loaded' } }]
  const [entry, home] = gallery('reader', {
    retry: { title: 'Retry', kind: 'video', open: '/', scenario, play },
    home: { title: 'Home', kind: 'shot', open: '/' },
  })

  expect(home).not.toHaveProperty('scenario')
  expect(entry).toMatchObject({ id: 'reader.retry', scenario: 'feed.failed', play })
})

test('rejects unsafe capture paths and remote routes', () => {
  const entry = { title: 'Home', kind: 'shot', open: '/' } as const

  expect(() => gallery('home', { '../file': entry })).toThrow()
  expect(() => gallery('home', { page: { ...entry, open: '//another.app' } })).toThrow()
})

test('scopes text and buttons without changing existing button region hints', () => {
  const ready = { text: 'Offline', within: { dialog: 'Preview' } }
  const play = [
    { tap: { button: 'Retry', within: { dialog: 'Preview' } } },
    { wait: { text: 'Loaded', within: { region: 'Stories' } } },
    { tap: { button: 'Save', within: { region: 'Stories' } } },
    { tap: { button: 'Subscribe', region: 'Ridgeline' } },
  ]

  const [entry] = gallery('news', {
    retry: { title: 'Retry', kind: 'video', open: '/', ready, play },
  })

  expect(entry.ready).toEqual(ready)
  expect(entry.play).toEqual(play)
})

test('rejects invalid scopes and ambiguous targets instead of dropping constraints', () => {
  const entry = { title: 'Retry', kind: 'video', open: '/' } as const
  const text = 'Loaded'

  for (const ready of [
    { text, within: { dialog: '' } },
    { text, within: { region: '   ' } },
    { text, within: { panel: 'Stories' } },
    { text, within: { dialog: 'Preview', region: 'Stories' } },
    { text, withn: { dialog: 'Preview' } },
    { text, region: 'Stories' },
    { text, button: 'Retry' },
    { button: 'Retry', region: 'Stories', within: { dialog: 'Preview' } },
    { testId: 'story', within: { dialog: 'Preview' } },
  ]) {
    expect(() => gallery('news', { retry: { ...entry, ready } })).toThrow(
      'Invalid gallery recipe news.retry',
    )
  }

  const misplaced = { wait: { text }, within: { dialog: 'Preview' } }

  expect(() => gallery('news', { retry: { ...entry, play: [misplaced] } })).toThrow()
})
