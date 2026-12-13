import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, open, test } from 'one/test'

test('pages and dismisses a gallery by dragging on macOS', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'onyxia-macos-drag-'))
  const executable = join(directory, 'drag')
  try {
    const localSource = resolve('scripts/lightbox-macos-drag.swift')
    const source = existsSync(localSource) ? localSource : resolve('sandbox/scripts/lightbox-macos-drag.swift')
    const compile = Bun.spawn(['xcrun', 'swiftc', source, '-o', executable], { stderr: 'inherit' })
    expect(await compile.exited).toBe(0)
    const app = await open('/lightbox-probe')
    await app.clock.advance(1000)
    await app.getByRole('button', { name: 'Open photos' }).tap()
    await app.clock.advance(500)
    await expect(app.getByText('First photo')).toExist()
    const drag = Bun.spawn([executable, process.env.ONYXIA_LIGHTBOX_BUNDLE_ID ?? 'dev.one.app.sandbox', 'page'], { stderr: 'inherit' })
    expect(await drag.exited).toBe(0)
    await app.clock.advance(1000)
    await expect(app.getByText('Second photo')).toExist()
    const dismiss = Bun.spawn([executable, process.env.ONYXIA_LIGHTBOX_BUNDLE_ID ?? 'dev.one.app.sandbox', 'dismiss'], { stderr: 'inherit' })
    expect(await dismiss.exited).toBe(0)
    await app.clock.advance(1000)
    await expect(app.getByRole('button', { name: 'Close' })).toHaveCount(0)
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}, { targets: ['macos'] })
