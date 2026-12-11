import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { unoCSSPlugin } from 'onyxia/unocss'

test('bundles unprefixed Attributify styles and regenerates them after source changes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'onyxia-unocss-'))

  try {
    const entry = join(root, 'index.ts')
    const component = join(root, 'views', 'nested', 'example.tsx')

    await mkdir(join(root, 'views', 'nested'), { recursive: true })
    await writeFile(entry, "import 'onyxia:uno.css'")
    await writeFile(component, '<div p="x-4 y-2" className="items-center" />')

    const plugins = [
      unoCSSPlugin({
        root,
        sources: ['views'],
        config: { safelist: ['text-red-600'] },
      }),
    ]

    async function buildStyles() {
      const result = await Bun.build({ entrypoints: [entry], plugins })
      const output = result.outputs.find((file) => file.path.endsWith('.css'))

      expect(output).toBeDefined()
      return output?.text()
    }

    const firstBuild = await buildStyles()

    expect(firstBuild).toContain('[p~="x-4"]')
    expect(firstBuild).toContain('[p~="y-2"]')
    expect(firstBuild).toContain('.items-center')
    expect(firstBuild).toContain('.text-red-600')
    expect(firstBuild).not.toContain('::backdrop')

    await writeFile(component, '<div p="x-8" />')

    const nextBuild = await buildStyles()

    expect(nextBuild).toContain('[p~="x-8"]')
    expect(nextBuild).not.toContain('[p~="x-4"]')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
