import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { version } from '../package.json'
import { devDependencies } from './package.json'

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

async function testHydration() {
  const html = bun('--conditions=octane-ssr', 'server.ts')

  assert.match(html, /<p class="counter">Ada 1<\/p>/)
  bun('build', 'browser.ts', '--target=browser', '--outfile=browser.js')

  const browser = await chromium.launch({ channel: 'chrome' })

  try {
    const page = await browser.newPage()
    const errors: string[] = []

    page.on('pageerror', (error) => errors.push(error.message))
    page.setDefaultTimeout(5000)
    await page.setContent('<main>' + html + '</main><aside></aside>')

    const original = await page.locator('p').elementHandle()

    assert(original)
    await page.addScriptTag({ path: join(cwd, 'browser.js'), type: 'module' })
    await page.locator('aside span').waitFor()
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
    await page.evaluate("window.state.ignored++; window.form.values.second = 'Mary'")
    await page.getByText('Mary').waitFor()
    await check(1)
    await page.evaluate('window.state.count++')
    await page.getByText('Ada 2').waitFor()
    await check(2)
    await page.evaluate("window.form.values.first = 'Ida'")
    await page.getByText('Ida 2').waitFor()
    await check(3)
    await page.evaluate('window.root.unmount()')
    await check(3, 1)
  } finally {
    await browser.close()
  }
}

try {
  const tarball = join(tools, 'dist', 'onyxia-js-octane-' + version + '.tgz')

  await cp(join(tools, 'consumer'), cwd, { recursive: true })
  await cp(tarball, join(cwd, 'package.tgz'))
  await Bun.write(
    join(cwd, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      dependencies: { '@onyxia-js/octane': './package.tgz', octane: devDependencies.octane },
    }),
  )

  bun('install', '--ignore-scripts')

  const installed = join(cwd, 'node_modules/@onyxia-js/octane/package.json')
  const pkg = await Bun.file(installed).json()

  assert.equal(pkg.version, version)
  assert.deepEqual(Object.keys(pkg.exports), ['./cx', './valtio', './valtio/form'])
  assert(!(await Bun.file(join(cwd, 'node_modules/react/package.json')).exists()))
  execFileSync(
    join(tools, '../node_modules/.bin/tsc'),
    [
      '--strict',
      '--noEmit',
      '--typeRoots',
      join(tools, '../node_modules/@types'),
      '--types',
      'node',
      '--target',
      'ES2022',
      '--module',
      'Preserve',
      '--allowImportingTsExtensions',
      'browser.ts',
      'server.ts',
    ],
    { cwd, stdio: 'inherit' },
  )

  await testState()
  await testHydration()
  console.log('Verified Octane package types, state, SSR and browser hydration')
} finally {
  await rm(cwd, { recursive: true, force: true })
}
