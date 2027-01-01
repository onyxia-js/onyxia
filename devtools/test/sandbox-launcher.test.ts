import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

test('paired checks use a private web server without launching a desktop app', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-paired-'))

  try {
    // Keep even a regressed launcher off the desktop. Only these shims are on PATH.
    for (const command of ['open', 'xdg-open', 'xcrun', 'adb']) {
      await writeFile(
        join(root, command),
        `#!${process.execPath}
        await Bun.write(process.env.HOME + '/launched', 'yes')
        process.exit(1)`,
        { mode: 0o755 },
      )
    }

    await writeFile(
      join(root, 'one'),
      `#!${process.execPath}
      const [command, ...args] = process.argv.slice(2)
      await Bun.write(process.env.HOME + '/' + command, JSON.stringify(args))
      if (command === 'dev') {
        console.log('http://127.0.0.1:54321/')
        setTimeout(() => process.exit(1), 3000)
      }`,
      { mode: 0o755 },
    )

    const child = Bun.spawn(
      [process.execPath, join(import.meta.dir, '../scripts/devtools-sandbox.ts'), '--test'],
      {
        env: { ...process.env, HOME: root, XDG_CACHE_HOME: root, PATH: root },
        stdout: 'ignore',
        stderr: 'inherit',
      },
    )

    expect(await child.exited).toBe(0)
    expect(await Bun.file(join(root, 'launched')).exists()).toBe(false)
    expect(existsSync(join(root, 'onyxia-devtools'))).toBe(false)
    expect(existsSync(join(root, 'Library/Caches/onyxia-devtools'))).toBe(false)
    expect(await Bun.file(join(root, 'dev')).json()).toEqual(['--port', '0'])
    expect(await Bun.file(join(root, 'test')).json()).toEqual([
      'tests/devtools-api.one.test.ts',
      '--target',
      'web',
      '--url',
      'http://127.0.0.1:54321',
    ])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
