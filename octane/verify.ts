import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import ts from 'typescript'
import { verifyShowcase } from './showcase'
import onyxia from '../package.json'
import { version, devDependencies } from './package.json'

const tools = import.meta.dir
const cwd = await mkdtemp(join(tmpdir(), 'onyxia-octane-'))
const bun = (...args: string[]) => execFileSync(process.execPath, args, { cwd, encoding: 'utf8' })

async function testState() {
  // Run the existing behavior tests against the tarball. Replace the single React
  // renderer test with an actual browser check for independent field updates.
  for (const file of ['valtio.test.ts', 'valtio-form.test.ts', 'valtio-projection.test.ts']) {
    const source = await Bun.file(join(tools, '../test', file)).text()

    await Bun.write(
      join(cwd, file),
      source
        .replace("'../src/valtio/form/index'", "'@onyxia-js/octane/valtio/form'")
        .replace("'onyxia/valtio'", "'@onyxia-js/octane/valtio'")
        .replace("'../dist/valtio/index.js'", "'@onyxia-js/octane/valtio'")
        .replace(
          "'../dist/valtio/state.js'",
          "'./node_modules/@onyxia-js/octane/dist/valtio/state.js'",
        ),
    )
  }

  bun('test', '--test-name-pattern', '^(?!field hooks only rerender for fields they read$)')
}

async function verifyModules(pkg: {
  name: string
  exports: Record<string, Record<string, string>>
}) {
  const keys = Object.keys(onyxia.exports)

  assert.deepEqual(Object.keys(pkg.exports), [
    ...keys,
    './renderer',
    './router',
    './interaction',
    './media',
    './tsconfig',
  ])

  for (const entry of Object.values(pkg.exports)) {
    for (const file of typeof entry === 'string' ? [entry] : Object.values(entry)) {
      assert(await Bun.file(join(cwd, 'node_modules', pkg.name, file)).exists(), file)
    }
  }

  bun('modules.ts', 'default')
  for (const mode of ['octane-ssr', 'browser']) {
    bun('--conditions=' + mode, 'modules.ts', mode)
  }

  const imports = (paths: string[]) =>
    paths
      .map((key, i) => 'export * as module' + i + " from '" + pkg.name + key.slice(1) + "'")
      .join('\n')

  const all = join(cwd, 'all.ts')

  await Bun.write(all, imports([...keys, './renderer', './router', './interaction', './media']))

  const entries = [
    all,
    ...['browser.ts', 'server.ts', 'app.ts', 'icons.ts'].map((file) => join(cwd, file)),
  ]

  const program = ts.createProgram(entries, {
    strict: true,
    noEmit: true,
    types: ['bun'],
    typeRoots: [join(cwd, 'node_modules/@types')],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.Preserve,
    allowImportingTsExtensions: true,
  })

  // Check the shipped declarations and their use sites, leaving third-party
  // declarations to their own packages (including optional toolchain peers).
  const files = program
    .getSourceFiles()
    .filter(
      (f) =>
        entries.includes(f.fileName) ||
        f.fileName.includes('/@onyxia-js/octane/') ||
        f.fileName.endsWith('/octane/dist/jsx-runtime.d.ts'),
    )

  const errors = files.flatMap((f) => [
    ...program.getSyntacticDiagnostics(f),
    ...program.getSemanticDiagnostics(f),
  ])

  if (errors.length) {
    throw Error(
      ts.formatDiagnostics(errors, {
        getCanonicalFileName: (name) => name,
        getCurrentDirectory: () => cwd,
        getNewLine: () => '\n',
      }),
    )
  }

  const browser = keys.filter(
    (key) => !/(\/bun|\/icons|\/unocss|\/pandacss\/preset|\/app-commands\/ai-sdk)$/.test(key),
  )

  await Bun.write(join(cwd, 'web.ts'), imports(browser) + "\nimport './browser'\n")
  console.log(
    'Verified',
    keys.length,
    'module imports and declarations. Bundling',
    browser.length,
    'browser entries.',
  )
}

async function bundleBrowser() {
  const result = await Bun.build({
    entrypoints: [join(cwd, 'web.ts')],
    target: 'browser',
    outdir: cwd,
    define: {
      'process.env': '{}',
      'process.env.NODE_ENV': '"production"',
      'process.env.ONE_PLATFORM': '"web"',
      'process.env.VXRN_PLATFORM': '"web"',
    },
    plugins: [
      {
        name: 'one-wasm-url',
        setup(build) {
          build.onResolve({ filter: /\.wasm\?url$/ }, (a) => ({
            path: resolve(dirname(a.importer), a.path.split('?')[0]),
          }))

          build.onLoad({ filter: /\.wasm$/ }, async (a) => ({
            contents: await Bun.file(a.path).bytes(),
            loader: 'file',
          }))
        },
      },
    ],
  })

  assert(result.success, result.logs.join('\n'))
}

async function testHydration() {
  const html = bun('--conditions=octane-ssr', 'server.ts')

  assert.match(html, /<p class="counter">Ada 1<\/p>/)
  await bundleBrowser()

  const browser = await chromium.launch({ channel: 'chrome' })

  try {
    const page = await browser.newPage()
    const errors: string[] = []

    page.on('pageerror', (error) => errors.push(error.stack?.slice(0, 450) ?? error.message))
    page.setDefaultTimeout(5000)
    await page.setContent(
      '<main>' +
        html +
        '</main><aside></aside><div id="input"></div><div id="switch"></div><div id="slider"></div><div id="grid"></div><div id="pad"></div><div id="accordion"></div><div id="swap"></div>',
    )

    const original = await page.locator('p').elementHandle()

    assert(original)
    await page.addStyleTag({ path: join(cwd, 'web.css') })
    await page.addScriptTag({ path: join(cwd, 'web.js'), type: 'module' })
    await page
      .locator('aside span')
      .waitFor()
      .catch((error) => {
        assert.deepEqual(errors, [])
        throw error
      })

    assert(await original.evaluate((node) => node === document.querySelector('p')))

    const check = async (renders: number, disposals = 0) => {
      await page.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      )

      assert.deepEqual(errors, [])
      assert.deepEqual(await page.evaluate('window.calls'), { renders, mounts: 1, disposals })
    }

    await check(1)
    await page.getByRole('textbox', { name: 'Name' }).fill('Kit')
    assert.equal(await page.evaluate('window.value'), 'Kit')
    await page.getByText('Beth').waitFor()
    await page.getByText('Initial', { exact: true }).waitFor()
    await page.evaluate("window.show('Replacement')")
    await page.getByText('Replacement', { exact: true }).waitFor()
    await page.getByText('Initial', { exact: true }).waitFor({ state: 'detached' })

    const pad = page.getByRole('button', { name: 'Position' })

    await pad.press('ArrowRight')
    assert.deepEqual(await page.evaluate('window.point'), { x: 1, y: 0 })
    // A center tap exercises One's web gesture binding independently of keyboard input.
    await pad.click()
    assert.deepEqual(await page.evaluate('window.point'), { x: 5, y: 5 })
    await page.getByRole('button', { name: 'Details' }).click()
    await page.getByText('More information').waitFor()
    await page.getByRole('slider', { name: 'Zoom' }).press('ArrowRight')
    assert.equal(await page.evaluate('window.zoom'), 6)
    await page.getByRole('switch', { checked: true }).click()
    await page.getByRole('switch', { checked: false }).waitFor()
    assert.deepEqual(await page.evaluate('window.store.getSnapshot()'), { on: false })
    await page.evaluate("window.state.ignored++; window.form.values.second = 'Mary'")
    await page.getByText('Mary').waitFor()
    await check(1)
    await page.evaluate('window.state.count++')
    await page.getByText('Ada 2').waitFor()
    await check(2)
    await page.evaluate("window.form.values.first = 'Ida'")
    await page.getByText('Ida 2').waitFor()
    await check(3)

    const drag = page.getByText('Drag sideways')

    await drag.scrollIntoViewIfNeeded()

    const rect = await drag.boundingBox()

    assert(rect)
    await page.mouse.move(rect.x + 24, rect.y + 20)
    await page.mouse.down()
    await page.mouse.move(rect.x + 104, rect.y + 20, { steps: 6 })
    assert.equal(await drag.evaluate((e) => e.closest('section')?.dataset.drag), '80')
    await page.mouse.up()
    await page.locator('section[data-returned="yes"]').waitFor()
    assert.equal((await drag.boundingBox())?.x, rect.x)
    await page.getByText('Stop 0', { exact: true }).hover()
    await page.mouse.wheel(0, 240)
    await page.waitForFunction(
      () => Number(document.querySelector('section[data-scroll]')?.getAttribute('data-scroll')) > 0,
    )

    await page.evaluate('window.root.unmount()')
    await check(3, 1)
  } finally {
    await browser.close()
  }
}

try {
  const tarball = join(tools, 'dist', 'onyxia-js-octane-' + version + '.tgz')

  const peers = Object.fromEntries(
    Object.entries(onyxia.devDependencies).filter(
      ([name]) =>
        (name in onyxia.peerDependencies && !name.includes('react')) ||
        ['@pandacss/dev', '@types/bun', '@types/react'].includes(name),
    ),
  )

  await cp(join(tools, 'consumer'), cwd, { recursive: true })
  await cp(tarball, join(cwd, 'package.tgz'))
  await Bun.write(
    join(cwd, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: {
        ...peers,
        '@onyxia-js/octane': './package.tgz',
        octane: devDependencies.octane,
      },
    }),
  )

  bun('install', '--ignore-scripts', ...(process.env.ONYXIA_OFFLINE ? ['--offline'] : []))

  const installed = join(cwd, 'node_modules/@onyxia-js/octane/package.json')
  const pkg = await Bun.file(installed).json()

  assert.equal(pkg.version, version)
  await verifyModules(pkg)
  bun('--conditions=octane-ssr', 'icons.ts')
  assert(!(await Bun.file(join(cwd, 'node_modules/react/package.json')).exists()))
  await testState()
  await testHydration()
  bun('node_modules/@onyxia-js/octane/renderer/cli.js', 'init')

  const preset = ts.readConfigFile(join(cwd, 'tsconfig.json'), ts.sys.readFile)
  const app = ts.parseJsonConfigFileContent(
    { ...preset.config, include: ['app', 'one.config.ts'] },
    ts.sys,
    cwd,
  )

  const diagnostics = [
    ...app.errors,
    ...ts.getPreEmitDiagnostics(ts.createProgram(app.fileNames, app.options)),
  ]

  assert.equal(
    diagnostics.length,
    0,
    ts.formatDiagnostics(diagnostics, {
      getCanonicalFileName: (path) => path,
      getCurrentDirectory: () => cwd,
      getNewLine: () => '\n',
    }),
  )

  // Keep the test driver and installed host on the same Octane runtime.
  await cp(join(tools, 'renderer/native/driver.ts'), join(cwd, 'driver.ts'))
  bun('renderer.ts')
  if (process.env.ONYXIA_VERIFY_SHOWCASE === '1') {
    bun('node_modules/@onyxia-js/octane/renderer/cli.js', 'doctor')
    bun('node_modules/@onyxia-js/octane/renderer/cli.js', 'build')
    await verifyShowcase(cwd)
    console.log('Verified the production component showcase in Chrome')
  }

  console.log('Verified Octane package types, state, SSR and browser hydration')
} finally {
  await rm(cwd, { recursive: true, force: true })
}
