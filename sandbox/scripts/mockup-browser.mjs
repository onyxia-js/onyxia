// Run after building both packages. Use a disposable app and intercept only the OS browser opener.
import { chromium, expect } from '@playwright/test'
import { execFile } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { promisify } from 'node:util'

const devtools = resolve(import.meta.dirname, '../../devtools')
const cwd = await mkdtemp(resolve(devtools, '.mockup-test-'))
const env = { ...process.env, PATH: cwd + ':' + process.env.PATH }
const cli = (...args) =>
  promisify(execFile)('bun', [resolve(devtools, 'dist/preview/cli.js'), ...args], {
    cwd,
    env,
    timeout: 30000,
  })
const file = 'temp/mockups/Checkout.preview.tsx'
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
try {
  for (const name of ['app', 'components', 'mocks', 'one.config.ts']) {
    await cp(resolve(devtools, 'sandbox', name), resolve(cwd, name), { recursive: true })
  }
  // Catch even a transient evaluation of the original service.
  const service = resolve(cwd, 'app/checkout.ts')
  await writeFile(
    service,
    (await readFile(service, 'utf8')) + "\nthrow Error('Real checkout loaded')\n",
  )
  await mkdir(resolve(cwd, 'temp'), { recursive: true })
  await cp(resolve(devtools, 'sandbox/examples'), resolve(cwd, 'temp/mockups'), { recursive: true })
  const draft = resolve(cwd, file)
  const original = (await readFile(draft, 'utf8')).replaceAll("from '../", "from '../../")
  await writeFile(draft, original)
  await writeFile(
    resolve(cwd, process.platform === 'darwin' ? 'open' : 'xdg-open'),
    '#!/bin/sh\necho "$1" >> opened\n',
    { mode: 0o700 },
  )
  const page = await browser.newPage()
  const opening = cli('open', file)
  opening.catch(() => {})
  const addresses = async () =>
    (await readFile(resolve(cwd, 'opened'), 'utf8').catch(() => '')).trim()
  await expect.poll(addresses, { timeout: 15000 }).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/)
  const url = await addresses()
  await page.goto(url)
  await opening
  const a = page.frameLocator('iframe[title="Inline"]')
  const b = page.frameLocator('iframe[title="Sheet"]')
  const press = (name) => page.getByRole('button', { name, exact: true }).click()
  await a.getByText('Express shipping', { exact: false }).click()
  await expect(a.getByText('Total $96.00')).toBeVisible()
  await expect(b.getByText('Total $84.00')).toBeAttached()
  await b.getByText('Apply selection').click()
  await press('Inspect')
  await expect(page.getByText('OrderTotal')).toBeVisible()
  await press('OrderTotal')
  await expect(b.locator('[data-preview-component="OrderTotal"]')).toHaveCSS(
    'outline-style',
    'solid',
  )
  await press('Decline payment')
  await expect(b.getByRole('alert')).toBeVisible()
  await expect(a.getByRole('alert')).toHaveCount(0)
  await b.getByRole('button', { name: 'Try again' }).click()
  await expect(b.getByText('Order placed')).toBeVisible()
  await expect(a.getByText('Place order')).toBeVisible()
  await press('Reset Sheet')
  await expect(b.getByText('Apply selection')).toBeVisible()
  await expect(a.getByText('Total $96.00')).toBeVisible()
  await press('Dark')
  await expect(a.locator('html')).toHaveCSS('color-scheme', 'dark')
  await page.getByLabel('Canvas width').selectOption('428')
  await expect(page.locator('iframe').first()).toHaveAttribute('width', '428')
  await press('Reset all')
  await expect(a.getByText('Total $84.00')).toBeVisible()
  await cli('open', file, '--export', 'Inline')
  await expect(page.locator('iframe')).toHaveCount(1)
  await writeFile(draft, original.replace('Low Tide', 'High Tide'))
  await expect(a.getByText('High Tide')).toBeVisible({ timeout: 12000 })
  const broken = 'temp/mockups/Error.preview.tsx'
  await writeFile(
    resolve(cwd, broken),
    "export function Fault(){throw Error('Render failure sentinel')}",
  )
  await expect(cli('open', broken)).rejects.toThrow(/Render failure sentinel/)
  await expect(cli('open', file, '--export', 'Unknown')).rejects.toThrow(/Unknown export/)
  await cli('open', file)
  await expect(page.locator('iframe')).toHaveCount(2)
  expect(await addresses()).toBe(url)
  console.log('Browser mockups passed')
} finally {
  await browser.close()
  await cli('stop')
  await rm(cwd, { recursive: true, force: true })
}
