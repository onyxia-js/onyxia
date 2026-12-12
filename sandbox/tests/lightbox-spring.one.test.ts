import { expect, open, test } from 'one/test'

test('completes spring thumbnail transitions', async () => {
  const app = await open('/lightbox-spring')
  await app.getByRole('button', { name: 'Open gallery' }).tap()
  await app.clock.advance(3000)
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.advance(200)
  await expect(app.getByRole('dialog', { name: 'Media viewer' })).toExist()
  await app.clock.advance(3000)
  await expect(app.getByRole('dialog', { name: 'Media viewer' })).toHaveCount(0)
}, { targets: ['headless', 'ios'] })
