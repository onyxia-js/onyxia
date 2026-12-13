import { expect, open, test } from 'one/test'

test('exposes a way to show hidden controls on iOS', async () => {
  const axe = process.env.ONYXIA_AXE_BINARY
  if (!axe?.startsWith('/')) throw new Error('Set ONYXIA_AXE_BINARY to the upstream AXe executable')
  const device = process.env.ONYXIA_IOS_UDID ?? '776C9DF1-2853-4636-93E4-EF125CF9B24C'
  const app = await open('/lightbox-probe')
  await app.clock.advance(500)
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.advance(800)
  const tap = Bun.spawn([axe, 'tap', '-x', '190', '-y', '400', '--udid', device])
  expect(await tap.exited).toBe(0)
  await app.clock.advance(800)
  const command = Bun.spawn([axe, 'describe-ui', '--minimal-keys', '--udid', device], { stdout: 'pipe', stderr: 'inherit' })
  const tree = await new Response(command.stdout).text()
  expect(await command.exited).toBe(0)
  expect(tree.includes('Show controls')).toBe(true)
  expect(tree.includes('Close')).toBe(false)
  await app.getByRole('button', { name: 'Show controls' }).tap()
  await expect(app.getByRole('button', { name: 'Close' })).toExist()
}, { targets: ['ios'] })
