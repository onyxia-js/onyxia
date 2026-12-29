import { test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'

test('Panda Select works in React web and One native JSX', () => {
  const dir = mkdtempSync('dist/select-')

  try {
    writeFileSync(
      dir + '/panda.config.mjs',
      `import { pandaPreset } from '../pandacss/preset/index.js'
       export default { presets: [pandaPreset], outdir: '${dir}/system', outExtension: 'mjs', forceImportExtension: true }`,
    )

    execFileSync('node_modules/.bin/panda', ['codegen', '--config', dir + '/panda.config.mjs'], {
      stdio: 'pipe',
    })

    writeFileSync(
      dir + '/app.tsx',
      `import { createSelect } from 'onyxia/pandacss'
       import { onyxiaSelect } from './system/recipes/index.mjs'

       const Select = createSelect(onyxiaSelect)
       function Days() {
         return <Select label="Days" value="2" options={[{ value: "2", label: "2" }]}
           onValueChange={value => value.toUpperCase()} />
       }
       // @ts-expect-error The generated recipe restricts the available sizes.
       const invalid = <Select label="Days" options={[]} variants={{ size: 'huge' }} />`,
    )

    // When One cannot resolve the app's React types, its JSX.Element is opaque to React.
    writeFileSync(
      dir + '/one-jsx.d.ts',
      'export namespace JSX { interface Element {} interface IntrinsicElements { button: {} } }',
    )

    for (const host of ['web', 'native']) {
      const config =
        host === 'web'
          ? {
              compilerOptions: {
                strict: true,
                noEmit: true,
                skipLibCheck: true,
                module: 'preserve',
                jsx: 'react-jsx',
                customConditions: ['web'],
                types: ['react'],
                paths: { 'one/jsx-runtime': ['./one-jsx.d.ts'] },
              },
            }
          : { extends: 'one/tsconfig/app', compilerOptions: { customConditions: ['native'] } }

      writeFileSync(dir + '/tsconfig.json', JSON.stringify({ ...config, include: ['app.tsx'] }))
      execFileSync('node_modules/.bin/tsc', ['-p', dir], { stdio: 'inherit' })
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}, 15000)
