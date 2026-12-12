import { expect, open, test } from 'one/test'

test('changes gallery video play and pause controls on macOS', async () => {
  const app = await open('/lightbox-video')
  await app.clock.advance(1000)
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.advance(500)
  await app.getByRole('button', { name: 'Next' }).tap()
  await app.clock.advance(400)
  await app.getByRole('button', { name: 'Next' }).tap()
  await app.clock.advance(1000)
  await app.getByRole('button', { name: 'Play' }).tap()
  await app.clock.advance(1000)
  await expect(app.getByRole('button', { name: 'Pause' })).toExist()
  await app.getByRole('button', { name: 'Pause' }).tap()
  await app.clock.advance(300)
  await expect(app.getByRole('button', { name: 'Play' })).toExist()
}, { targets: ['macos'] })
