import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { pandaPreset, pandaReset } from 'onyxia/pandacss/preset'

test('the standalone import and opt-in Panda reset ship the same HTML selectors', async () => {
  expect(pandaPreset.globalCss).toBeUndefined()

  const dir = mkdtempSync('dist/reset-test-')

  try {
    await Bun.write(dir + '/app.ts', "import 'onyxia/reset'")

    const bundle = await Bun.build({ entrypoints: [dir + '/app.ts'], target: 'browser' })

    expect(bundle.success).toBe(true)

    const standalone = await bundle.outputs.find((file) => file.path.endsWith('.css'))!.text()

    // Bun can lower light-dark() to paired custom properties for older browsers.
    const accent = standalone.match(/accent-color: var\(--onyxia-primary, (.+)\);/)?.[1]

    expect([
      'light-dark(#2456c5, #a9baff)',
      'var(--buncss-light, #2456c5) var(--buncss-dark, #a9baff)',
    ]).toContain(accent)

    expect(standalone).toContain('font: inherit')
    await Bun.write(
      dir + '/panda.config.mjs',
      `
      import { pandaPreset, pandaReset } from '../pandacss/preset/index.js'
      export default {
        presets: [pandaPreset], globalCss: pandaReset, outdir: '${dir}/system',
        theme: { extend: { tokens: { radii: { md: { value: '13px' } } } } },
      }
    `,
    )

    const result = Bun.spawnSync([
      'node_modules/.bin/panda',
      'cssgen',
      '--config',
      dir + '/panda.config.mjs',
      '-o',
      dir + '/styles.css',
    ])

    expect(result.exitCode, result.stderr.toString()).toBe(0)

    const panda = await Bun.file(dir + '/styles.css').text()

    expect(panda).toContain('--radii-md: 13px')
    expect(panda).toContain('border-radius: var(--radii-md)')
    expect(panda).toContain('accent-color: var(--colors-onyxia-primary)')
    for (const [css, prefix] of [
      [standalone, '--onyxia-'],
      [panda, '--colors-onyxia-'],
    ] as const) {
      const rules = css.replaceAll('"', '').split('}')
      const controls = rules.findIndex((rule) =>
        rule.includes(':where(button, input, select, textarea) {'),
      )

      const fields = rules.findIndex((rule) =>
        rule.includes(':where(input:not([type]), input[type=text]'),
      )

      expect(rules[controls]).toContain('color: inherit')
      expect(fields).toBeGreaterThan(controls)
      expect(rules[fields]).toContain('textarea, select) {')
      expect(rules[fields]).not.toContain('button')
      expect(rules[fields]).not.toContain('checkbox')
      expect(rules[fields]).toContain(`color: var(${prefix}foreground`)
      expect(rules[fields]).toContain(`background-color: var(${prefix}background`)
    }

    for (const selector of Object.keys(pandaReset)) {
      expect(panda).toContain(selector)
      expect(standalone.replaceAll('"', '')).toContain(selector.replaceAll('"', ''))
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
