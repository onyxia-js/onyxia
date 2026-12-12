import { expect, open, test } from 'one/test'

test('honors the configured thumbnail transition duration', async () => {
  const app = await open('/lightbox-transition')
  await app.getByRole('button', { name: 'Open gallery' }).tap()
  await app.clock.advance(1200)
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.advance(200)
  await expect(app.getByRole('dialog', { name: 'Media viewer' })).toExist()
  await app.clock.advance(1200)
  await expect(app.getByRole('dialog', { name: 'Media viewer' })).toHaveCount(0)
}, { targets: ['headless', 'ios'] })
