import { expect, open, test } from 'one/test'

test('keeps the selected source trigger visible on iOS', async () => {
  const app = await open('/lightbox-scroll')
  await app.clock.advance(500)
  await app.getByRole('button', { name: 'Open first photo' }).tap()
  await app.clock.advance(500)
  await expect(app.getByRole('button', { name: 'Source stationary' })).toExist()
  await app.getByRole('button', { name: 'Next' }).tap()
  await app.clock.advance(700)
  await expect(app.getByRole('button', { name: 'Source moved' })).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.advance(700)
  await expect(app.getByRole('button', { name: 'Gallery moved' })).toExist()
}, { targets: ['ios'] })
