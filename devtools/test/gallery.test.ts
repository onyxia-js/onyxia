import { expect, test } from 'bun:test'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

test('agents can list missing and supplied media without an app or capture driver', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'gallery-test-'))
  const cli = join(import.meta.dir, '../gallery/cli.web.js')
  const run = (action: string) =>
    Bun.spawnSync(
      [process.execPath, cli, action, '--json', '--platform', 'ios', '--appearance', 'dark'],
      {
        cwd,
        env: { ...process.env, ONYXIA_GALLERY: Bun.resolveSync('onyxia/gallery', import.meta.dir) },
      },
    )

  function list() {
    const { stdout, stderr, exitCode, signalCode } = run('list')

    if (exitCode !== 0 || !stdout.length) {
      throw new Error(
        `Gallery list returned no catalog (exit ${exitCode}, signal ${signalCode}). ${stderr.toString()}`,
      )
    }

    return JSON.parse(stdout.toString())
  }

  try {
    await mkdir(join(cwd, 'src'))
    await writeFile(join(cwd, 'package.json'), '{"name":"Example"}')
    await writeFile(
      join(cwd, 'src/gallery.ts'),
      `
      import { gallery } from 'onyxia/gallery'
      const ready = { button: 'Retry', within: { dialog: 'Preview' } }
      export default gallery('news', {
        retry: {
          open: '/', scenario: 'offline', kind: 'video', title: 'Retry', ready,
          play: [{ tap: ready }, { wait: { text: 'Loaded', within: { region: 'Stories' } } }],
        },
      })
    `,
    )

    const output = 'artifacts/gallery/ios/dark/news.retry.mp4'

    expect(list()).toMatchObject([
      {
        status: 'missing',
        scenario: 'offline',
        output,
        ready: { button: 'Retry', within: { dialog: 'Preview' } },
        play: [
          { tap: { button: 'Retry', within: { dialog: 'Preview' } } },
          { wait: { text: 'Loaded', within: { region: 'Stories' } } },
        ],
      },
    ])

    await Bun.write(join(cwd, output), 'placeholder')
    expect(list()).toMatchObject([{ status: 'ready', media: 'news.retry.mp4' }])

    expect(run('capture').exitCode).not.toBe(0)
    expect(run('check').exitCode).not.toBe(0)
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
