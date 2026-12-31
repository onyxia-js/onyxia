import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

test('discovers feature files alongside legacy catalogs and rejects duplicate IDs', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'gallery-files-'))
  const list = (...args: string[]) =>
    Bun.spawnSync(
      [process.execPath, join(import.meta.dir, '../gallery/cli.web.js'), 'list', '--json', ...args],
      {
        cwd,
        env: { ...process.env, ONYXIA_GALLERY: Bun.resolveSync('onyxia/gallery', import.meta.dir) },
      },
    )

  try {
    await Bun.write(join(cwd, 'package.json'), '{"name":"example"}')
    await Bun.write(
      join(cwd, 'src/gallery.ts'),
      "import {gallery} from 'onyxia/gallery'; export default gallery('home',{welcome:{title:'Welcome',kind:'shot',open:'/'}})",
    )

    const source = 'src/settings/outcomes.gallery.ts'

    await Bun.write(
      join(cwd, source),
      `
      import {journey} from 'onyxia/gallery'
      export default journey('membership',{open:'/pouches'},{
        appeal:{},receipt:{play:[
          {fill:{testId:'appeal-explanation'},input:'explanation'},
          {waitForAbsence:{text:'Saving',within:{region:'Status'}}}
        ]}
      })
    `,
    )

    expect(JSON.parse(list().stdout.toString())).toHaveLength(3)
    expect(
      JSON.parse(
        list('membership.receipt', '--platform', 'ios', '--appearance', 'dark').stdout.toString(),
      ),
    ).toMatchObject([
      {
        source,
        output: 'artifacts/gallery/ios/dark/membership.receipt.png',
        play: [
          { fill: { testId: 'appeal-explanation' }, input: 'explanation' },
          { waitForAbsence: { text: 'Saving', within: { region: 'Status' } } },
        ],
      },
    ])

    await Bun.write(
      join(cwd, 'src/settings/gallery.ts'),
      "export {default} from './outcomes.gallery'",
    )

    const duplicate = list()

    expect(duplicate.exitCode).not.toBe(0)
    expect(duplicate.stderr.toString()).toContain('duplicate gallery ID membership.appeal')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
