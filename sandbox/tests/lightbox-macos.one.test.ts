import { expect, open, test } from 'one/test'

test('opens pages and closes using macOS controls', async () => {
  const app = await open('/lightbox')
  await app.clock.advance(1000)
  await expect(app.getByRole('button', { name: 'Open photos' })).toExist()
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.advance(500)
  await expect(app.getByText('First photo')).toExist()
  await app.getByRole('button', { name: 'Next' }).tap()
  await app.clock.advance(500)
  await expect(app.getByText('Second photo')).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.advance(500)
  await expect(app.getByRole('button', { name: 'Close' })).toHaveCount(0)
  await expect(app.getByRole('button', { name: 'Open photos' })).toExist()
}, { targets: ['macos'] })
