import { expect, open, test } from 'one/test'

test('isolates and restores background accessibility on iOS', async () => {
  const configuredAxe = process.env.ONYXIA_AXE_BINARY
  if (!configuredAxe?.startsWith('/')) throw new Error('Set ONYXIA_AXE_BINARY to the upstream AXe executable')
  const axe: string = configuredAxe
  const device = process.env.ONYXIA_IOS_UDID ?? '776C9DF1-2853-4636-93E4-EF125CF9B24C'
  async function accessibilityTree() {
    const process = Bun.spawn([axe, 'describe-ui', '--minimal-keys', '--udid', device], { stdout: 'pipe', stderr: 'inherit' })
    const tree = await new Response(process.stdout).text()
    expect(await process.exited).toBe(0)
    return tree
  }
  const app = await open('/lightbox-probe')
  await app.clock.advance(500)
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.advance(800)
  const openTree = await accessibilityTree()
  expect(openTree.includes('Close')).toBe(true)
  expect(openTree.includes('Open photos')).toBe(false)
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.advance(500)
  expect((await accessibilityTree()).includes('Open photos')).toBe(true)
}, { targets: ['ios'] })
