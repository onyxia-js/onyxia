import { expect, test } from 'bun:test'
import { journey, runGallery, type GalleryDriver } from 'onyxia/gallery'
import { locate, waitForAbsence } from '../sandbox/tests/gallery-locator'

function session(events: string[], sheetCount?: (elapsed: number) => number): GalleryDriver {
  let elapsed = 0
  const buttons = [
    { region: 'Profile', name: 'Done' },
    { region: 'Settings', name: 'Done' },
  ]

  const lookup = (kind: string, name: string, matches = 1) => {
    events.push(kind + ' ' + name)
    return {
      async count() {
        if (name === 'sheet' && sheetCount) {
          return sheetCount(elapsed)
        }

        return matches
      },
      async text() {
        return name
      },
      async tap() {
        events.push('tap')
      },
      async fill(value: string) {
        throw Error(value)
      },
    }
  }

  const app = {
    clock: {
      async advance(ms: number) {
        elapsed += ms
        events.push('advance ' + ms)
        if (elapsed > 2000) {
          throw Error('Exceeded test clock budget')
        }
      },
      async settle() {
        throw Error('Unexpected settle')
      },
    },
    getByRole(role: string, { name = '' } = {}) {
      return lookup(
        role,
        name,
        role === 'button' ? buttons.filter((b) => b.name === name).length : 1,
      )
    },
    getByTestId(id: string) {
      return lookup('id', id)
    },
    getByText(text: string) {
      return lookup('text', text)
    },
  }

  return {
    open() {},
    async wait(target) {
      expect(await locate(app, target).count()).toBe(1)
    },
    waitForAbsence: (target) => waitForAbsence(app, target),
    async tap(target) {
      const locator = locate(app, target)

      expect(await locator.count()).toBe(1)
      await locator.tap()
    },
    async fill(target) {
      await locate(app, target).fill('synthetic draft')
    },
  }
}

test('One rejects both scope forms before any global lookup or tap', async () => {
  for (const target of [
    { button: 'Done', within: { region: 'Profile' } },
    { button: 'Done', region: 'Settings' },
    { text: 'Done', within: { dialog: 'Editor' } },
  ]) {
    const next = { tap: { testId: 'next' } }

    for (const entries of [
      journey('settings', { open: '/', ready: target }, { editor: { play: [next] } }),
      ...[{ wait: target }, { waitForAbsence: target }, { tap: target }].map((step) =>
        journey('settings', { open: '/' }, { editor: { play: [step, next] } }),
      ),
    ]) {
      const events: string[] = []

      await expect(runGallery(entries, session(events))).rejects.toThrow('Gallery scope')
      expect(events).toEqual([])
    }
  }
})

test('One maps unscoped targets and Gallery redacts textbox failures', async () => {
  const events: string[] = []
  const entries = journey(
    'settings',
    { open: '/', ready: { text: 'Profile' } },
    {
      editor: {
        play: [
          { tap: { testId: 'profile-done' } },
          { waitForAbsence: { button: 'Cancel' } },
          { fill: { textbox: 'Explanation' }, input: 'draft' },
        ],
      },
    },
  )

  const error = await runGallery(entries, session(events)).catch((error) => error)

  expect(error.message).toBe('Gallery fill failed at settings.editor')
  expect(error.cause).toBeUndefined()
  expect(events).toEqual([
    'text Profile',
    'id profile-done',
    'tap',
    'button Cancel',
    'textbox Explanation',
  ])
})

const dismissal = journey(
  'settings',
  { open: '/' },
  { closed: { play: [{ waitForAbsence: { testId: 'sheet' } }, { tap: { testId: 'next' } }] } },
)

test('One checks immediately and stops advancing as soon as the sheet disappears', async () => {
  for (const [delay, advances] of [
    [0, 0],
    [550, 6],
    [2000, 20],
  ] as const) {
    const events: string[] = []
    const driver = session(events, (elapsed) => (elapsed < delay ? 1 : 0))

    await runGallery(dismissal, driver)

    expect(events).toEqual(['id sheet', ...Array(advances).fill('advance 100'), 'id next', 'tap'])
  }
})

test('One times out on a held sheet before the next action', async () => {
  const events: string[] = []
  const driver = session(events, () => 1)

  await expect(runGallery(dismissal, driver)).rejects.toThrow(
    'Gallery target still present after 2000 ms',
  )

  expect(events).toEqual(['id sheet', ...Array(20).fill('advance 100')])
})

test('One propagates locator errors during dismissal without retrying or continuing', async () => {
  const events: string[] = []
  const failure = Error('Locator failed')
  const driver = session(events, (elapsed) => {
    if (elapsed > 0) {
      throw failure
    }

    return 1
  })

  await expect(runGallery(dismissal, driver)).rejects.toBe(failure)
  expect(events).toEqual(['id sheet', 'advance 100'])
})
