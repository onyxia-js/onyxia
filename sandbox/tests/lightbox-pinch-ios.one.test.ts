import { expect, open, test } from 'one/test'

test('pinch zooms and resets an image on iOS simulator', async () => {
  const axe = process.env.ONYXIA_AXE_BINARY
  if (!axe?.startsWith('/')) {
    throw new Error('Set ONYXIA_AXE_BINARY to the absolute path of the upstream AXe executable')
  }
  const device = process.env.ONYXIA_IOS_UDID ?? '776C9DF1-2853-4636-93E4-EF125CF9B24C'
  const app = await open('/lightbox-zoom')
  await app.clock.advance(500)
  await app.getByRole('button', { name: 'Open gallery' }).tap()
  await app.clock.advance(500)
  await expect(app.getByRole('button', { name: 'Image fits' })).toExist()
  const pinch = Bun.spawn([axe, 'gesture', 'pinch', '-x', '190', '-y', '350', '--radius', '50', '--scale', '2', '--udid', device], { stdout: 'ignore', stderr: 'inherit' })
  expect(await pinch.exited).toBe(0)
  await app.clock.advance(800)
  await expect(app.getByRole('button', { name: 'Reset enlarged image' })).toExist()
  await app.getByRole('button', { name: 'Reset enlarged image' }).tap()
  await app.clock.advance(800)
  await expect(app.getByRole('button', { name: 'Image fits' })).toExist()
}, { targets: ['ios'] })
