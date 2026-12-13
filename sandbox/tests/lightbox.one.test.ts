import { expect, open, test } from 'one/test'

test('opens, pages, and closes a lightbox', async () => {
  const app = await open('/lightbox-probe')
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await expect(app.getByRole('image', { name: 'Color grid' })).toExist()
  await app.clock.settle()
  await expect(app.getByRole('image', { name: 'Color grid' })).toExist()
  await expect(app.getByRole('alert')).toHaveCount(0)
  await app.getByRole('button', { name: 'Next' }).tap()
  await expect(app.getByRole('image', { name: 'Second color grid' })).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('dialog', { name: 'Media viewer' })).toHaveCount(0)
  await expect(app.getByRole('button', { name: 'Open photos' })).toExist()
}, { targets: ['headless'] })

test('swiping the image pages the gallery', async () => {
  const app = await open('/lightbox-probe')
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.settle()
  const image = app.getByRole('image', { name: 'Color grid' })
  await expect(image).toExist()
  await app.drag({ locator: image, x: 280, y: 100 }, { locator: image, x: 40, y: 100 }, { durationMs: 300 })
  await app.clock.settle()
  await expect(app.getByRole('image', { name: 'Second color grid' })).toExist()
}, { targets: ['headless', 'ios'] })

test('a zoom animation can be interrupted by paging and closing', async () => {
  const app = await open('/lightbox-probe')
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.settle()
  await app.getByRole('button', { name: 'Zoom in' }).tap()
  await app.clock.advance(80)
  await app.getByRole('button', { name: 'Next' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('image', { name: 'Second color grid' })).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('dialog', { name: 'Media viewer' })).toHaveCount(0)
}, { targets: ['headless', 'ios'] })


test('swiping the video surface returns to the preceding image', async () => {
  const app = await open('/lightbox-probe')
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.settle()
  await app.getByRole('button', { name: 'Next' }).tap()
  await app.getByRole('button', { name: 'Next' }).tap()
  await app.clock.settle()
  await app.drag({ x: 60, y: 300 }, { x: 300, y: 300 }, { durationMs: 300 })
  await app.clock.settle()
  await expect(app.getByRole('image', { name: 'Second color grid' })).toExist()
}, { targets: ['headless', 'ios'] })
