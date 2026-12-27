import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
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
      export const same = boundary('feed.load',live) === live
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
