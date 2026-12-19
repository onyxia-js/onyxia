import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createOctaneCompiler } from 'octane/compiler/bundler'
import ts from 'typescript'
import onyxia from '../package.json'
import { devDependencies as versions } from './package.json'

const tools = import.meta.dir
const root = dirname(tools)
const subpaths = ['./cx', './valtio', './valtio/form'] as const
const exports = Object.fromEntries(
  subpaths.map((key) => {
    const entry = onyxia.exports[key]

    return [
      key,
      {
        types: entry.types,
        'octane-ssr': entry.default.replace('./dist/', './ssr/'),
        default: entry.default,
      },
    ]
  }),
)

const manifest = {
  name: '@onyxia-js/octane',
  version: onyxia.version,
  type: 'module',
  license: 'MIT',
  repository: onyxia.repository,
  files: ['dist', 'ssr'],
  exports,
  peerDependencies: { octane: versions.octane },
  dependencies: { '@octanejs/valtio': versions['@octanejs/valtio'] },
}

function replaceOnce(code: string, before: string, after: string) {
  assert.equal(code.split(before).length, 2, 'Review Octane conversion for ' + before)
  return code.replace(before, after)
}

async function convert(stage: string) {
  // The codemod edits its nearest manifest as well as the source files.
  await Bun.write(
    join(stage, 'package.json'),
    JSON.stringify({ name: 'onyxia', private: true, type: 'module' }),
  )

  const folders = [...new Set(subpaths.map((key) => key.split('/')[1]))]
  const sources = folders.flatMap((folder) => [
    ...new Bun.Glob('src/' + folder + '/**/*.{ts,tsx}').scanSync(root),
  ])

  for (const file of sources) {
    const input = await readFile(join(root, file), 'utf8')

    await Bun.write(
      join(stage, file),
      input
        .replaceAll('created by onyxia/valtio.', 'created by @onyxia-js/octane/valtio.')
        .replaceAll(' from React. */', ' from Octane. */'),
    )
  }

  const result = Bun.spawnSync(
    [join(tools, 'node_modules/.bin/octane-codemod'), 'src', '--target', 'tsx', '--json'],
    { cwd: stage, stderr: 'inherit' },
  )

  const report = JSON.parse(result.stdout.toString())

  assert.deepEqual(report.files.map(({ file }: { file: string }) => file).sort(), sources.sort())
  assert.deepEqual(report.missing, [])
  for (const file of report.files) {
    const issues = [...file.notes, ...file.diagnostics]

    assert.equal(issues.length, 0, file.file + ' ' + JSON.stringify(issues))
  }

  assert.equal(result.exitCode, 0, 'Octane codemod failed')

  // Octane's Context is the provider itself.
  const provider = join(stage, 'src/valtio/pinned-proxy.ts')

  await writeFile(
    provider,
    replaceOnce(
      await readFile(provider, 'utf8'),
      'createElement(context.Provider,',
      'createElement(context,',
    ),
  )

  await copyFile(join(tools, 'tsconfig.build.json'), join(stage, 'tsconfig.json'))
  execFileSync(join(root, 'node_modules/.bin/tsc'), ['-p', 'tsconfig.json'], {
    cwd: stage,
    stdio: 'inherit',
  })

  execFileSync(process.execPath, [join(root, 'scripts/rewrite-internal-imports.ts')], {
    cwd: stage,
    stdio: 'inherit',
  })
}

function checkImports(file: string, code: string, server: boolean) {
  const allowed = new Set([
    '@octanejs/valtio/vanilla',
    ...(server
      ? ['octane/server', 'octane/internal/server']
      : ['octane', 'octane/internal/client', '@octanejs/valtio/react']),
  ])

  for (const { fileName } of ts.preProcessFile(code, true, true).importedFiles) {
    assert(fileName.startsWith('.') || allowed.has(fileName), file + ' imports ' + fileName)
  }
}

async function compile(stage: string) {
  const compiler = createOctaneCompiler({ root: stage })

  for (const file of new Bun.Glob('**/*.{js,d.ts}').scanSync(join(stage, 'dist'))) {
    const id = join(stage, 'dist', file)
    const input = await readFile(id, 'utf8')

    if (file.endsWith('.d.ts')) {
      checkImports(file, input, false)
      continue
    }

    for (const environment of ['client', 'server'] as const) {
      const server = environment === 'server'
      let code = input

      // A server render only reads snapshots. The binding's useSnapshot imports client hooks.
      if (server && file === 'valtio/state-react.js') {
        code = replaceOnce(
          code,
          "import { useSnapshot as valtioUseSnapshot } from '@octanejs/valtio/react'",
          "import { snapshot as valtioUseSnapshot } from '@octanejs/valtio/vanilla'",
        )
      }

      if (server && file === 'valtio/form/controller.js') {
        code = replaceOnce(
          code,
          "import { useSnapshot } from '@octanejs/valtio/react'",
          "import { snapshot as useSnapshot } from '@octanejs/valtio/vanilla'",
        )
      }

      // TypeScript emit alone leaves hooks without Octane's per-call-site keys.
      const result = compiler.transform(code, id, {
        environment,
        dev: false,
        explicitRuntimeRequests: true,
        hmr: false,
      })

      const output = result && result.kind !== 'none' ? result.code : code

      checkImports(file, output, server)
      await Bun.write(server ? join(stage, 'ssr', file) : id, output)
    }
  }
}

const stage = await mkdtemp(join(tools, '.stage-'))

try {
  await convert(stage)
  await compile(stage)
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
