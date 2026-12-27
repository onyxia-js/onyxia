import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('release preparation updates both packages and the frozen workspace lockfile', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'onyxia-release-'))

  try {
    mkdirSync(join(cwd, 'devtools'))
    mkdirSync(join(cwd, '.changelog'))
    for (const path of ['package.json', 'devtools/package.json', 'bun.lock']) {
      copyFileSync(path, join(cwd, path))
    }

    const version = '999.0.0-beta.1'

    writeFileSync(join(cwd, '.changelog/version'), version)
    writeFileSync(
      join(cwd, '.changelog/devtools.md'),
      '---\nhype: 10\n---\n\n### DevTools changes\n',
    )

    const output = execFileSync(process.execPath, [resolve('scripts/release.ts'), 'prepare'], {
      cwd,
      encoding: 'utf8',
    })

    expect(output.trim()).toBe(version)

    for (const path of ['package.json', 'devtools/package.json']) {
      expect((await Bun.file(join(cwd, path)).json()).version).toBe(version)
    }

    const lock = Bun.JSONC.parse(await Bun.file(join(cwd, 'bun.lock')).text())

    expect(lock.workspaces.devtools.version).toBe(version)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
