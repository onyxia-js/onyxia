import assert from 'node:assert/strict'
import { dirname, join, relative } from 'node:path'
import { createOctaneCompiler } from 'octane/compiler/bundler'
import { devDependencies } from '../package.json'

// The full one/ui barrel also compiles Dialog and Popover, which Octane rejects.
// Select just the required UI and Scroll files. SkinContext is private too.
export async function compileOne(stage: string, environment: 'client' | 'server') {
  const root = dirname(Bun.resolveSync('one/package.json', import.meta.dir))
  const version = (await Bun.file(join(root, 'package.json')).json()).version

  assert.equal(version, devDependencies.one)

  const ui = dirname(Bun.resolveSync('one/ui', import.meta.dir))
  const compiler = createOctaneCompiler({ root: stage })
  const runtime = environment === 'server' ? 'octane/server' : 'octane'
  const entry = join(stage, 'one-entry.js')
  const parts = [
    'Field',
    'Slider',
    'Switch',
    'Checkbox',
    'Progress',
    'Accordion',
    'Collapsible',
    'Focus',
  ]

  const source = (file: string) => JSON.stringify(join(ui, file + '.js'))

  await Bun.write(
    entry,
    [
      ...parts.map((name) => 'export * as ' + name + ' from ' + source(name)),
      'export {Input,TextArea} from ' + source('Input'),
      'export {Toggle,ToggleGroup} from ' + source('Toggle'),
      'export {VirtualList} from ' + source('VirtualList'),
      'export {Scroll} from ' + source('../platform/Scroll'),
      'export {SkinContext} from ' + source('../skin/context'),
      'export {Gestures,useGesture} from "one/gestures"',
    ].join('\n'),
  )

  const result = await Bun.build({
    entrypoints: [entry],
    target: 'browser',
    minify: { whitespace: true },
    external: ['octane', 'one/values'],
    plugins: [
      {
        name: 'one-octane',
        setup(build) {
          // Keep a single copy of One's live values shared with the application.
          build.onResolve({ filter: /\/values\.web\.js$/ }, () => ({
            path: 'one/values',
            external: true,
          }))

          build.onResolve({ filter: /\.wasm\?url$/ }, (args) => ({
            path: join(dirname(args.importer), args.path.split('?')[0]),
            namespace: 'one-wasm',
          }))

          build.onLoad({ filter: /.*/, namespace: 'one-wasm' }, async (args) => {
            const data = Buffer.from(await Bun.file(args.path).bytes()).toString('base64')

            return {
              contents: 'export default "data:application/wasm;base64,' + data + '"',
              loader: 'js',
            }
          })

          build.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({
            path: 'jsx',
            namespace: 'one-jsx',
          }))

          build.onLoad({ filter: /.*/, namespace: 'one-jsx' }, () => ({
            contents: `
        import {createElement} from "${runtime}"
        export {Fragment} from "${runtime}"
        export function jsx(type, props, key) {
          return createElement(type, key == null ? props : {...props,key})
        }
        export {jsx as jsxs}
      `,
            loader: 'js',
          }))

          build.onLoad({ filter: /\.js$/ }, async (args) => {
            const code = await Bun.file(args.path).text()

            if (!code.includes('from"react"')) {
              return
            }

            let source = code
              .replaceAll('from"react"', 'from"octane"')
              .replaceAll('.nativeEvent', '')

            if (args.path.endsWith('/ui/Input.js')) {
              assert.equal(source.split('onChange:').length, 2)
              source = source.replace('onChange:', 'onInput:')
            }

            // The compiler skips node_modules. Assign a unique staged source ID
            // for hook slots, leaving actual relative imports anchored in One.
            const id = join(stage, 'one', relative(root, args.path).replace(/\.js$/, '.tsx'))
            const result = compiler.transform(source, id, {
              environment,
              dev: false,
              explicitRuntimeRequests: true,
              hmr: false,
            })

            return { contents: result?.code ?? source, loader: 'js' }
          })
        },
      },
    ],
  })

  assert.equal(result.outputs.length, 2)

  const [js, css] = result.outputs

  assert(css.path.endsWith('.css'))
  assert(js.path.endsWith('.js'))
  await Bun.write(
    join(stage, environment === 'client' ? 'dist' : 'server/dist', 'octane-one.css'),
    css,
  )

  return (
    '// Adapted from One ' +
    version +
    ' (MIT). See LICENSE.one.\nimport "./octane-one.css"\n' +
    (await js.text())
  )
}
