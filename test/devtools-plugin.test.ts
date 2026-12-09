import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { devtoolsPlugin } from 'onyxia/devtools'
import { productionTweaks } from 'onyxia/devtools/workspace/bun'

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

test('production tweaks return the supplied defaults without React hooks', async () => {
  const root = await mkdtemp(join(import.meta.dir, '.production-tweaks-'))

  try {
    const entry = join(root, 'app.ts')

    await writeFile(
      entry,
      `
      import { createTweakStore, useTweak as tweak } from 'onyxia/tweaks';
      import * as tweaks from 'onyxia/tweaks';
      let evaluations = 0;
      export const defaults = [tweak(++evaluations), tweaks.useTweak(false), tweak('blue')];
      export const count = evaluations;
      export const entries = createTweakStore().entries();
    `,
    )

    const build = await Bun.build({
      entrypoints: [entry],
      outdir: join(root, 'out'),
      packages: 'external',
      plugins: [productionTweaks()],
    })

    const bundle = await import(join(root, 'out', 'app.js'))

    expect(build.success).toBe(true)
    expect(bundle.defaults).toEqual([1, false, 'blue'])
    expect(bundle.count).toBe(1)
    expect(bundle.entries).toEqual([])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
