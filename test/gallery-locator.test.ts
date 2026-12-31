import { expect, test } from 'bun:test'
import { journey, runGallery, type GalleryDriver } from 'onyxia/gallery'
import { locate } from '../sandbox/tests/gallery-locator'

function session(events: string[]): GalleryDriver {
  const buttons = [
    { region: 'Profile', name: 'Done' },
    { region: 'Settings', name: 'Done' },
  ]

  const lookup = (kind: string, name: string, matches = 1) => {
    events.push(kind + ' ' + name)
    return {
      async count() {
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
    async waitForAbsence(target) {
      expect(await locate(app, target).count()).toBe(0)
    },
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
