import { expect, open, test, type TestApp } from 'one/test'
import { journey, runGallery } from 'onyxia/gallery'
import { locate } from './gallery-locator'

test('Gallery reopens a lightbox after its close button disappears', async () => {
  const launch = { button: 'Open landscape' }
  const close = { button: 'Close' }
  const shots = journey('photos', { open: '/lightbox', ready: launch }, {
    opened: { play: [{ tap: launch }, { wait: close }] },
    reopened: {
      play: [{ tap: close }, { waitForAbsence: close }, { tap: launch }, { wait: close }],
    },
  })

  let app: TestApp
  await runGallery(shots, {
    async open(entry) { app = await open(entry.open) },
    async wait(target) {
      const locator = locate(app, target)
      await app.clock.settle()
      await expect(locator).toHaveCount(1)
    },
    async waitForAbsence(target) {
      const locator = locate(app, target)
      await app.clock.settle()
      await expect(locator).toHaveCount(0)
    },
    async tap(target) {
      const locator = locate(app, target)
      await expect(locator).toHaveCount(1)
      await locator.tap()
    },
  })
}, { targets: ['headless', 'web'] })
