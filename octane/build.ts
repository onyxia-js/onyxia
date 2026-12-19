import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  copyFile,
  cp,
  symlink,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises'

import { builtinModules } from 'node:module'
import { dirname, join } from 'node:path'
import { createOctaneCompiler } from 'octane/compiler/bundler'
import ts from 'typescript'
import onyxia from '../package.json'
import { devDependencies as versions } from './package.json'
import { bundleRenderer, rendererExports } from './renderer/bundle'
import { compileOne } from './one'
import { adapt, declarations, prepare } from './transforms'

const tools = import.meta.dir
const root = dirname(tools)
const exports = Object.fromEntries(
  Object.entries(onyxia.exports).map(([key, entry]) => [
    key,
    {
      types: entry.types,
      'octane-ssr': entry.default.replace('./dist/', './ssr/'),
      ...('browser' in entry
        ? { browser: entry.browser }
        : key === './video-frame'
          ? { browser: './dist/video-frame/browser.js' }
          : {}),
      default: entry.default,
    },
  ]),
)

const { react, '@json-render/react': jsonReact, ...peers } = onyxia.peerDependencies
const { react: reactMeta, '@json-render/react': jsonMeta, ...meta } = onyxia.peerDependenciesMeta
const { valtio, ...dependencies } = onyxia.dependencies
const manifest = {
  name: '@onyxia-js/octane',
  version: onyxia.version,
  type: 'module',
  license: 'MIT',
  repository: onyxia.repository,
  files: ['dist', 'ssr', 'renderer'],
  bin: { 'onyxia-octane': './renderer/cli.js' },
  exports: { ...exports, ...rendererExports },
  peerDependencies: {
    ...peers,
    one: onyxia.devDependencies.one,
    octane: versions.octane,
    '@pandacss/dev': onyxia.devDependencies['@pandacss/dev'],
  },
  peerDependenciesMeta: { ...meta, '@pandacss/dev': { optional: true } },
  dependencies: {
    ...dependencies,
    '@tsrx/oxc': versions['@tsrx/oxc'],
    '@octanejs/valtio': versions['@octanejs/valtio'],
  },
}

// Generate declarations and host assets from this checkout, never a stale dist/.
async function buildOriginal(stage: string) {
  const base = join(stage, 'base')

  await mkdir(base)
  for (const item of [
    'src',
    'assets',
    'scripts',
    'package.json',
    'tsconfig.json',
    'tsconfig.lightbox-web.json',
  ]) {
    await cp(join(root, item), join(base, item), { recursive: true })
  }

  await symlink(join(root, 'node_modules'), join(base, 'node_modules'), 'dir')
  execFileSync(process.execPath, ['run', 'build'], { cwd: base, stdio: 'inherit' })
}

async function convert(stage: string) {
  await Bun.write(
    join(stage, 'package.json'),
    JSON.stringify({ name: 'onyxia', private: true, type: 'module' }),
  )

  const sources = [...new Bun.Glob('src/**/*.{ts,tsx}').scanSync(root)]

  for (const file of sources) {
    const input = await readFile(join(root, file), 'utf8')

    await Bun.write(join(stage, file), prepare(file.slice(4).replace(/\.tsx?$/, ''), input))
  }

  const result = Bun.spawnSync(
    [join(tools, 'node_modules/.bin/octane-codemod'), 'src', '--target', 'tsx', '--json'],
    { cwd: stage, stderr: 'inherit' },
  )

  const report = JSON.parse(result.stdout.toString())

  assert.deepEqual(report.files.map(({ file }: { file: string }) => file).sort(), sources.sort())
  assert.deepEqual(report.missing, [])
  for (const file of report.files) {
    // Spread warnings refer to the text bindings patched in prepare() or native radios.
    const issues = [...file.notes, ...file.diagnostics].filter(
      (note) =>
        !(
          (note.rule === 'native-text-change' &&
            /^src\/(controls\/(color-picker|editors|pin-input|segments|select|typeahead)|app-commands\/palette\/index)\.tsx$/.test(
              file.file,
            )) ||
          (note.rule === 'descriptor-children' && file.file === 'src/polish/transitions.tsx')
        ),
    )

    assert.equal(issues.length, 0, file.file + ' ' + JSON.stringify(issues))
  }

  assert.equal(result.exitCode, 0, 'Octane codemod failed')
  await copyFile(join(tools, 'host.ts'), join(stage, 'src/octane-host.ts'))
  await copyFile(join(tools, 'registry.ts'), join(stage, 'src/json-render/registry.ts'))
}

const packages = new Set([
  ...Object.keys(manifest.dependencies),
  ...Object.keys(manifest.peerDependencies),
])

function checkImports(file: string, code: string, server: boolean) {
  for (const { fileName: id } of ts.preProcessFile(code, true, true).importedFiles) {
    if (
      id.startsWith('.') ||
      (id.startsWith('node:') && builtinModules.includes(id.slice(5))) ||
      id === 'bun'
    ) {
      continue
    }

    const name = id
      .split('/')
      .slice(0, id.startsWith('@') ? 2 : 1)
      .join('/')

    assert(packages.has(name), file + ' imports ' + id)
    if (server && file.endsWith('.js')) {
      assert(
        !['octane', 'octane/internal/client', '@octanejs/valtio/react'].includes(id),
        file + ' imports ' + id,
      )
    }
  }
}

// json-render's schema has no renderer dependency. Bundle that subpath alone
// so package managers never install the React peer of its parent package.
async function schemaModule() {
  const schema = await Bun.build({
    entrypoints: [Bun.resolveSync('@json-render/react/schema', root)],
    external: ['@json-render/core', 'zod'],
    target: 'browser',
    format: 'esm',
  })

  assert.equal(schema.outputs.length, 1)

  const code = await schema.outputs[0].text()

  checkImports('json-render/catalog/schema.js', code, true)
  return '// Adapted from @json-render/react/schema (Apache-2.0). See LICENSE.json-render.\n' + code
}

async function compile(stage: string) {
  const compiler = createOctaneCompiler({ root: stage })
  const schema = await schemaModule()
  const sources = [...new Bun.Glob('**/*.{ts,tsx}').scanSync(join(stage, 'src'))]
  const originals = [
    ...new Bun.Glob('**/*').scanSync({ cwd: join(stage, 'base/dist'), onlyFiles: true }),
  ]

  const transpiler = new Bun.Transpiler({ loader: 'ts', target: 'browser' })

  for (const environment of ['client', 'server'] as const) {
    const server = environment === 'server'
    const cwd = server ? join(stage, 'server') : stage
    const dir = join(cwd, 'dist')

    for (const file of originals) {
      if (file.endsWith('.d.ts')) {
        if (!server) {
          await Bun.write(
            join(dir, file),
            declarations(file.slice(0, -5), await readFile(join(stage, 'base/dist', file), 'utf8')),
          )
        }
      } else if (!file.endsWith('.js') && !file.endsWith('.tsx') && !file.endsWith('.ts')) {
        await Bun.write(join(dir, file), Bun.file(join(stage, 'base/dist', file)))
      } else if (file.endsWith('.ts') || file.endsWith('.tsx')) {
        await Bun.write(join(dir, file), Bun.file(join(stage, 'src', file)))
      }
    }

    for (const file of sources) {
      if (/\.d\.(?:\w+\.)?ts$/.test(file)) {
        continue
      }

      const id = join(stage, 'src', file)
      const stem = file.replace(/\.tsx?$/, '')
      const code = adapt(stem, await readFile(id, 'utf8'), server)
      const result = compiler.transform(code, id, {
        environment,
        dev: false,
        explicitRuntimeRequests: true,
        hmr: false,
      })

      // Octane lowers JSX. Its hook-only pass leaves TypeScript intact.
      const output = result && result.kind !== 'none' ? result.code : code
      const js = result?.kind === 'compile' ? output : transpiler.transformSync(output)

      await Bun.write(join(dir, stem + '.js'), js)
    }

    await Bun.write(join(dir, 'octane-one.js'), await compileOne(stage, environment))
    await copyFile(join(tools, 'LICENSE.one'), join(dir, 'LICENSE.one'))
    await Bun.write(join(dir, 'json-render/catalog/schema.js'), schema)
    await copyFile(
      join(root, 'node_modules/@json-render/react/LICENSE'),
      join(dir, 'json-render/catalog/LICENSE.json-render'),
    )

    if (!server) {
      execFileSync(
        join(root, 'node_modules/.bin/tsc'),
        ['-p', join(tools, 'tsconfig.build.json'), '--outDir', join(dir, 'json-render')],
        { stdio: 'inherit' },
      )
    }

    execFileSync(process.execPath, [join(root, 'scripts/rewrite-internal-imports.ts')], {
      cwd,
      stdio: 'inherit',
    })

    if (!server) {
      // Browser bundlers otherwise try to compile the Apple-only dynamic import.
      const frame = await readFile(join(dir, 'video-frame/index.js'), 'utf8')
      const web = frame.match(/  if \(One\.platform === "web"\) \{\n([\s\S]*?)\n  \}/)

      assert(
        web?.index && web[1].includes('import("./web.js")'),
        'Review the web video-frame implementation',
      )

      await writeFile(
        join(dir, 'video-frame/browser.js'),
        frame.slice(0, web.index) + web[1] + '\n}\n',
      )
    }

    for (const file of new Bun.Glob('**/*.{ts,js,tsx}').scanSync(dir)) {
      checkImports(file, await readFile(join(dir, file), 'utf8'), server)
    }

    // Check platform variants, CSS, native sources and license files too.
    for (const file of originals) {
      if (server && file.endsWith('.d.ts')) {
        continue
      }

      assert(
        await Bun.file(join(dir, file)).exists(),
        'Missing ' + environment + ' artifact ' + file,
      )
    }

    if (server) {
      await rename(dir, join(stage, 'ssr'))
    }
  }
}

async function compareExports(stage: string) {
  const names = async (path: string) => Object.keys(await import(path)).sort()
  let count = 0

  for (const [key, entry] of Object.entries(exports)) {
    const expected = await names(join(stage, 'base', entry.default))

    count += expected.length

    for (const target of [entry.default, entry['octane-ssr']]) {
      assert.deepEqual(
        await names(join(stage, target)),
        expected,
        'Named exports changed for ' + key + ' in ' + target,
      )
    }
  }

  console.log(
    'Matched',
    count,
    'runtime exports across',
    Object.keys(exports).length,
    'subpaths for both targets',
  )
}

const stage = await mkdtemp(join(tools, '.stage-'))

try {
  await buildOriginal(stage)
  await convert(stage)
  await compile(stage)
  await compareExports(stage)
  await bundleRenderer(stage)
  await copyFile(join(root, 'LICENSE'), join(stage, 'LICENSE'))
  await copyFile(join(tools, 'README.md'), join(stage, 'README.md'))
  await writeFile(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n')

  const output = join(tools, 'dist')

  await mkdir(output, { recursive: true })
  execFileSync('npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', output], {
    cwd: stage,
    stdio: 'inherit',
  })
} finally {
  await rm(stage, { recursive: true, force: true })
}
