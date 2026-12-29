import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { productionScenarios } from 'onyxia/scenarios/bun'

test.each(['production', 'development'])('scenario boundaries in a %s bundle', async (mode) => {
  const root = await mkdtemp(join(import.meta.dir, '.scenarios-'))

  try {
    const entry = join(root, 'app.ts')

    await writeFile(
      entry,
      `
      import {boundary} from 'onyxia/scenarios'
      const live = async () => 'live'
      const api = { async read() { return this === api } }
      const wrapped = boundary('feed', api)
      export const same = boundary('feed.load',live) === live && wrapped === api && await wrapped.read()
    `,
    )

    const build = () =>
      Bun.build({
        entrypoints: [entry],
        plugins: [productionScenarios()],
        define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
        target: 'bun',
      })

    const output = (await build()).outputs[0]!
    const source = await output.text()

    expect(source.includes('Unhandled boundary')).toBe(mode === 'development')
    if (mode === 'production') {
      const file = join(root, 'built.mjs')

      await writeFile(file, source)
      expect((await import(file)).same).toBe(true)
      await writeFile(
        entry,
        "import {defineScenario} from 'onyxia/scenarios'; console.log(defineScenario({id:'demo'}))",
      )

      await expect(build()).rejects.toThrow()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('One production export keeps live operations and rejects scenario setup imports', async () => {
  const root = await mkdtemp(join(import.meta.dir, '.scenarios-'))
  const route = join(root, 'routes/index.tsx')
  const exportApp = (outdir: string) =>
    Bun.spawnSync(
      [join(import.meta.dir, '../node_modules/.bin/one'), 'export', '--outdir', outdir],
      {
        cwd: root,
        env: { ...process.env, NODE_ENV: 'production' },
      },
    )

  try {
    await mkdir(join(root, 'routes'))
    await writeFile(join(root, 'package.json'), '{"name":"scenario-export","private":true}')
    await writeFile(
      join(root, 'one.config.ts'),
      `
      import { productionScenarios } from 'onyxia/scenarios/bun'
      export default { bun: { plugins: [productionScenarios()] } }
      `,
    )

    await writeFile(
      join(root, 'development.ts'),
      `
      import { defineScenario, registerScenarios } from 'onyxia/scenarios'
      registerScenarios([defineScenario({ id: 'fixture.offline', setup() {} })])
      `,
    )

    await writeFile(
      route,
      `
      import { boundary } from 'onyxia/scenarios'
      if (process.env.NODE_ENV === 'development') void import('../development')
      const live = async () => 'live'
      const load = boundary('feed.load', live)
      const api = {load: live}
      const wrapped = boundary('feed', api)
      export default function Page() {
        return <main>{load === live && wrapped === api ? 'same-operation' : 'wrapped-operation'}</main>
      }
      `,
    )

    const outdir = join(root, 'shipping')
    const result = exportApp(outdir)

    expect(result.exitCode, result.stderr.toString()).toBe(0)

    const html = await Bun.file(join(outdir, 'index.html')).text()

    expect(html.includes('same-operation')).toBe(true)

    const scripts = Array.from(new Bun.Glob('**/*.js').scanSync(outdir))

    expect(scripts.length).toBeGreaterThan(0)
    for (const script of scripts) {
      const source = await Bun.file(join(outdir, script)).text()

      for (const marker of ['fixture.offline', 'onyxia.scenarios.boundary', 'scenario boundary']) {
        expect(source.includes(marker), `${script} contains ${marker}`).toBe(false)
      }
    }

    await writeFile(
      route,
      `
      import { defineScenario } from 'onyxia/scenarios'
      export default function Page() {
        return <main>{defineScenario({ id: 'demo', setup() {} }).id}</main>
      }
      `,
    )

    const rejected = exportApp(join(root, 'rejected'))

    expect(rejected.exitCode).not.toBe(0)
    expect(rejected.stderr.toString()).toMatch(/No matching export.*defineScenario/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 30_000)

test('published scenario types infer method parameters and reject invalid overrides', () => {
  const result = Bun.spawnSync([
    join(import.meta.dir, '../node_modules/.bin/tsc'),
    '--ignoreConfig',
    '--module',
    'preserve',
    '--target',
    'es2022',
    '--strict',
    '--exactOptionalPropertyTypes',
    '--noEmit',
    '--skipLibCheck',
    join(import.meta.dir, 'scenarios.types.ts'),
  ])

  expect(result.exitCode, result.stdout.toString() + result.stderr.toString()).toBe(0)
})
