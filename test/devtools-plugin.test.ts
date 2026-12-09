import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { devtoolsPlugin } from 'onyxia/devtools'

test('DevTools bundles only the configured tabs and installs their instrumentation', async () => {
  const root = await mkdtemp(join(import.meta.dir, '.devtools-plugin-'))

  try {
    const registry = new URL('../dist/devtools/ui/registry.js', import.meta.url)
    const entry = join(root, 'app.ts')
    const css = join(root, 'styled-system', 'css.ts')

    await mkdir(join(root, 'styled-system'))
    await writeFile(css, 'export const css = (value: string) => value')
    await writeFile(
      entry,
      `
      import { tabs } from ${JSON.stringify(registry.pathname)};
      import { css } from './styled-system/css';
      export const ids = tabs.map(({ id }) => id);
      export const className = css('example');
    `,
    )

    const build = await Bun.build({
      entrypoints: [entry],
      outdir: join(root, 'out'),
      packages: 'external',
      plugins: [
        devtoolsPlugin({
          modules: ['onyxia/devtools/styles'],
          root: import.meta.dir,
        }),
      ],
    })

    expect(build.success).toBe(true)

    const output = await build.outputs[0].text()

    expect(output).toContain('id: "styles"')
    expect(output).not.toContain('id: "tweaks"')
    expect(output).toContain('onyxia/devtools/bridge')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
