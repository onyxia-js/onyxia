import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { devtoolsPlugin, previewPlugins } from '@onyxia-js/devtools'
import { preview } from '@onyxia-js/devtools/preview'

test('static catalog, lazy evaluation, stable names, external includes and production exclusion', async () => {
  const root = await mkdtemp(join(import.meta.dir, '.catalog-'))

  try {
    const app = join(root, 'app')

    await mkdir(app)

    const file = join(root, 'Avatar.preview.tsx')
    const source = `throw Error('fixture sentinel')
 export function LongName(){return null}
 export const Primary=()=>null, Count=2
 export type Internal={}
 export function helper(){}
 export default function Default(){}`

    await writeFile(file, source)

    const modules = ['@onyxia-js/devtools/preview']

    expect(devtoolsPlugin({ root }).previewCatalog).toBeUndefined()

    const plugin = devtoolsPlugin({
      root: app,
      modules,
      previews: { include: ['../*.preview.tsx', '../Avatar.preview.tsx'] },
    })

    const scan = plugin.previewCatalog!
    const catalog = scan()

    expect(catalog.contents).toContain('Long Name')
    expect(catalog.sources.size).toBe(1)

    const entry = join(app, 'catalog.js')

    await writeFile(entry, catalog.contents)

    const { previews } = await import(entry)

    expect(previews.map((p: { id: string }) => p.id)).toEqual([
      '../Avatar#LongName',
      '../Avatar#Primary',
    ])

    await expect(previews[0].load()).rejects.toThrow('fixture sentinel')

    const main = join(app, 'main.ts')

    await writeFile(main, 'export const app = true')

    const output = await Bun.build({
      entrypoints: [main],
      plugins: [plugin],
      define: { 'process.env.NODE_ENV': '"production"' },
      splitting: true,
    })

    expect(output.success).toBe(true)
    expect(output.outputs).toHaveLength(1)
    expect(await output.outputs[0].text()).not.toContain('fixture sentinel')
    await rename(file, join(root, 'Other.preview.tsx'))
    expect(scan().contents).toContain('../Other#Primary')
    await rm(join(root, 'Other.preview.tsx'))
    expect(scan().sources.size).toBe(0)
    await writeFile(join(app, 'preview.setup.tsx'), 'export default function Setup(){}')
    await writeFile(join(app, 'New.preview.tsx'), source)

    const conventional = devtoolsPlugin({ root: app, modules }).previewCatalog!()

    expect(conventional.contents).toContain('preview.setup.tsx')
    expect(conventional.contents).toContain('New#Primary')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('helper keeps callbacks and defaults local', () => {
  const onClick = () => 42
  const Button = ({ label }: { label: string; onClick: () => number }) => label
  const Primary = preview(Button)({ label: 'Save', onClick })

  expect(Primary().props.onClick).toBe(onClick)
  expect(Primary.preview.Component).toBe(Button)
})

test('the generated test host rejects source requests before invoking an editor', async () => {
  const root = await mkdtemp(join(import.meta.dir, '.preview-host-'))

  try {
    await writeFile(
      join(root, 'one.config.ts'),
      `
      const previewCatalog = () => ({ contents: '', sources: new Map([['Card.tsx', 'Card.tsx']]) })
      export default { bun: { plugins: [{ previewCatalog }] } }
    `,
    )

    await writeFile(join(root, 'test.ts'), '')
    // The child stands in for One. Its PATH contains only these two local executables.
    await writeFile(
      join(root, 'one'),
      `#!${process.execPath}
      const app = await Bun.file('App.tsx').text()
      const endpoint = app.match(/endpoint="([^"]+)"/)?.[1]
      if (!endpoint) process.exit(2)
      const response = await fetch(endpoint + '?source=Card.tsx', {method: 'POST'})
      process.exit(response.status === 403 ? 0 : 1)
    `,
      { mode: 0o755 },
    )

    await writeFile(
      join(root, 'open'),
      `#!${process.execPath}
      await Bun.write('../editor-called', '')
    `,
      { mode: 0o755 },
    )

    const child = Bun.spawn(
      [process.execPath, join(import.meta.dir, '../dist/preview/cli.js'), '--test', 'test.ts'],
      {
        cwd: root,
        env: { ...process.env, PATH: root },
      },
    )

    expect(await child.exited).toBe(0)
    expect(await Bun.file(join(root, 'editor-called')).exists()).toBe(false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('preview help and malformed test invocations never load the app or launch One', async () => {
  const root = await mkdtemp(join(import.meta.dir, '.preview-args-'))

  try {
    await writeFile(
      join(root, 'one.config.ts'),
      "await Bun.write('loaded', 'yes'); export default {}",
    )

    for (const args of [
      ['--help'],
      ['-h'],
      ['--target', 'web', '--test', 'test.ts'],
      ['--test'],
      ['--test', '--target', 'web'],
      ['--tset', 'test.ts'],
    ]) {
      const child = Bun.spawn(
        [process.execPath, join(import.meta.dir, '../dist/preview/cli.js'), ...args],
        {
          cwd: root,
          env: { ...process.env, PATH: root },
          stdout: 'pipe',
          stderr: 'pipe',
        },
      )

      const help = args[0] === '--help' || args[0] === '-h'

      expect(await child.exited).toBe(help ? 0 : 1)
      expect(await new Response(help ? child.stdout : child.stderr).text()).toContain(
        'onyxia-preview --test',
      )

      expect(await Bun.file(join(root, 'loaded')).exists()).toBe(false)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('service substitution applies to transitive preview imports only', async () => {
  const root = await mkdtemp(join(import.meta.dir, '.services-'))

  try {
    await mkdir(join(root, 'ui'))
    await writeFile(join(root, 'app.ts'), "export const checkout='live checkout'")
    await writeFile(join(root, 'mock.ts'), "export const checkout='fake checkout'")
    await writeFile(join(root, 'ui/summary.ts'), "export {checkout} from '../app'")

    const main = join(root, 'main.ts')

    await writeFile(main, "import {checkout} from './ui/summary'; console.log(checkout)")

    const plugin = devtoolsPlugin({
      root,
      modules: ['@onyxia-js/devtools/preview'],
      previews: { mocks: { './app': './mock.ts' } },
    })

    for (const preview of [true, false]) {
      const build = await Bun.build({
        entrypoints: [main],
        plugins: preview ? previewPlugins([plugin]) : [plugin],
      })

      const result = await build.outputs[0].text()

      expect(result).toContain(preview ? 'fake checkout' : 'live checkout')
      expect(result).not.toContain(preview ? 'live checkout' : 'fake checkout')
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
