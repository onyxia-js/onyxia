import * as skin from 'one/skin'
import { Slider as OneSlider } from 'one/ui'
import { test, expect, spyOn } from 'bun:test'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { act, create } from 'react-test-renderer'
import * as gestures from 'one/gestures'
import * as controls from 'onyxia/controls'
import { createSlotControl } from 'onyxia/pandacss'

test('generated artwork recipes reach the rendered slots and preserve caller classes', async () => {
  const dir = mkdtempSync('dist/artwork-')
  const gesture = spyOn(gestures, 'useGesture').mockImplementation(() => () => {})
  // One hosts use their own React dispatcher. Keep the Onyxia tree and replace only host parts.
  const provider = spyOn(skin, 'SkinProvider').mockImplementation(({ children }) => <>{children}</>)
  const sliderParts = (['Root', 'Track', 'Control', 'Indicator', 'Thumb', 'Value'] as const).map(
    (part) =>
      spyOn(OneSlider, part).mockImplementation(({ className, children }: any) => (
        <div className={className}>{typeof children === 'function' ? null : children}</div>
      )),
  )

  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true
  try {
    writeFileSync(
      dir + '/panda.config.mjs',
      `import {pandaPreset} from '../pandacss/preset/index.js'
 export default {presets:[pandaPreset],outdir:'${dir}/system',outExtension:'mjs',forceImportExtension:true}`,
    )

    const build = Bun.spawnSync([
      'node_modules/.bin/panda',
      'codegen',
      '--config',
      dir + '/panda.config.mjs',
    ])

    if (build.exitCode) {
      throw new Error(build.stderr.toString())
    }

    const cssgen = Bun.spawnSync([
      'node_modules/.bin/panda',
      'cssgen',
      '--config',
      dir + '/panda.config.mjs',
      '-o',
      dir + '/style.css',
    ])

    if (cssgen.exitCode) {
      throw new Error(cssgen.stderr.toString())
    }

    const stylesheet = readFileSync(dir + '/style.css', 'utf8')
    const recipes = await import('../' + dir + '/system/recipes/index.mjs')
    const names = [
      'Stepper',
      'AngleInput',
      'AnchorPicker',
      'VectorInput',
      'GradientPicker',
      'ProgressEditor',
      'SeedInput',
      'Monitor',
      'PathEditor',
      'Slider',
    ] as const

    for (const name of names) {
      const recipe = recipes['onyxia' + name]
      const variants = { size: 'lg', variant: 'filled' }
      const parts = recipe(variants)

      expect(stylesheet).toContain('.' + parts.root.split(' ')[0] + ' {')
      if (name !== 'Slider') {
        expect(stylesheet).toContain('.' + parts.root.split(' ')[0] + '--variant_filled')
      }

      const Control = createSlotControl(controls[name] as React.ComponentType<any>, recipe)
      let root!: ReturnType<typeof create>

      try {
        const extra =
          name === 'VectorInput'
            ? { linked: true }
            : name === 'GradientPicker'
              ? { defaultValue: controls.parseGradient('conic-gradient(#123,#456)') }
              : name === 'Monitor'
                ? { read: () => 10, active: false }
                : name === 'Slider'
                  ? { dragRange: true, defaultValue: [10, 20], showValue: true }
                  : {}

        await act(async () => {
          root = create(
            <Control
              label={name}
              variants={variants}
              className="caller"
              classNames={{ root: 'override' }}
              {...extra}
            />,
          )
        })

        const classes = root.root
          .findAll((n) => typeof n.type === 'string')
          .flatMap((n) => (n.props.className ?? '').split(' '))

        for (const [part, css] of Object.entries(parts)) {
          for (const token of String(css).split(' ')) {
            expect(classes, name + '.' + part).toContain(token)
          }
        }

        expect(classes).toContain('override')
        expect(classes).toContain('caller')
      } finally {
        await act(async () => root?.unmount())
      }
    }
  } finally {
    gesture.mockRestore()
    provider.mockRestore()
    for (const part of sliderParts) {
      part.mockRestore()
    }

    realm.IS_REACT_ACT_ENVIRONMENT = previous
    rmSync(dir, { recursive: true, force: true })
  }
})
