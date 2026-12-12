import { expect, open, test } from 'one/test'

test('reports zoom and reset state on macOS', async () => {
  const app = await open('/lightbox-zoom')
  await app.clock.advance(1000)
  await app.getByRole('button', { name: 'Open gallery' }).tap()
  await app.clock.advance(500)
  await expect(app.getByRole('button', { name: 'Image fits' })).toExist()
  await app.getByRole('button', { name: 'Zoom in' }).tap()
  await app.clock.advance(800)
  await expect(app.getByRole('button', { name: 'Reset enlarged image' })).toExist()
  await app.getByRole('button', { name: 'Reset enlarged image' }).tap()
  await app.clock.advance(800)
  await expect(app.getByRole('button', { name: 'Image fits' })).toExist()
}, { targets: ['macos'] })
