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
