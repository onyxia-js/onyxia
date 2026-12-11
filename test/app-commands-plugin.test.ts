import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { productionAppCommands } from 'onyxia/app-commands/bun'
import { isSnapshot } from '../src/devtools/protocol.ts'

test.each(['production', 'development'])(
  'app command metadata in a %s Bun build',
  async (mode) => {
    const root = await mkdtemp(join(import.meta.dir, '.app-commands-plugin-'))

    try {
      const entry = join(root, 'app.ts')

      await writeFile(
        entry,
        `
        import { registerAppCommand as register, listAppCommands, runAppCommand } from 'onyxia/app-commands'
        import * as commands from 'onyxia/app-commands'

        const registration = register({
          id: 'bundle.count',
          title: 'Update count',
          group: 'Counters',
          description: 'registry description marker',
          effects: { summary: 'effect disclosure marker', appState: true },
          input: { fields: {
            values: { type: 'array', default: [3],
              items: { type: 'integer', minimum: 0, description: 'array item marker' },
            },
          } },
          result: { fields: { count: { type: 'integer', description: 'result field marker' } } },
          availability: { ready: () => true, readyWhen: 'readiness note marker' },
          execution: { concurrency: 'overlap', timeoutMs: 1000, retryable: true },
          run({ values }) { return { count: values[0] } },
        } satisfies commands.AppCommandSpec)

        const effect = commands.defineEffect({
          id: 'bundle.effect',
          title: 'Notify counters',
          description: 'namespace import marker',
        })

        let evaluations = 0
        const dynamic = register({
          id: 'bundle.dynamic',
          title: 'Dynamic command',
          description: (++evaluations, 'computed description marker'),
          run() {},
        })

        const spread = register({
          ...{ description: 'spread fallback marker' },
          id: 'bundle.spread',
          title: 'Spread command',
          description: 'spread override marker',
          run() {},
        })

        function shadowed(register) {
          return register({ description: 'shadowed function marker' })
        }
        export const unrelated = shadowed((value) => value.description)
        export const snapshot = listAppCommands().filter(({ id }) => id.startsWith('bundle.'))
        export const count = evaluations
        export const invocation = await runAppCommand('bundle.count')
        export const invalid = await runAppCommand('bundle.count', { values: [-1] })
        registration.dispose()
        effect.dispose()
        dynamic.dispose()
        spread.dispose()
        `,
      )

      const build = await Bun.build({
        entrypoints: [entry],
        outdir: join(root, 'out'),
        packages: 'external',
        define: { 'process.env.NODE_ENV': JSON.stringify(mode) },
        plugins: [productionAppCommands()],
      })

      expect(build.success).toBe(true)

      const code = await build.outputs[0].text()
      const bundle = await import(join(root, 'out', 'app.js'))
      const command = bundle.snapshot.find(({ id }) => id === 'bundle.count')

      for (const marker of [
        'registry description marker',
        'effect disclosure marker',
        'array item marker',
        'result field marker',
        'readiness note marker',
        'namespace import marker',
      ]) {
        expect(code.includes(marker)).toBe(mode === 'development')
      }

      expect(code).toContain('spread override marker')
      expect(bundle.unrelated).toBe('shadowed function marker')
      expect(bundle.count).toBe(1)
      expect(command.description).toBe(
        mode === 'development' ? 'registry description marker' : undefined,
      )

      expect(command.execution).toEqual({
        concurrency: 'overlap',
        timeoutMs: 1000,
        ...(mode === 'development' ? { retryable: true } : {}),
      })

      expect(command.title).toBe('Update count')
      expect(command.group).toBe('Counters')
      expect(isSnapshot({ actions: bundle.snapshot, tweaks: [] })).toBe(true)
      expect(bundle.invocation.result).toEqual({ count: 3 })
      expect(bundle.invalid.error.code).toBe('invalid_selection')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  },
)
