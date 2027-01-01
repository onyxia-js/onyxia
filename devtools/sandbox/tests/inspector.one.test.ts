import { expect, open, test, type TestApp } from 'one/test'
import { runGallery } from 'onyxia/gallery'
import { locate } from '../../../sandbox/tests/gallery-locator'
import inspector from '../../scripts/inspector.gallery'
import { retryExport } from '../review'

async function review(appearance: 'light' | 'dark') {
  const images = new Map<string, string>()
  let app!: TestApp

  await runGallery(inspector, {
    async open(entry) {
      expect(entry.scenario).toBe(retryExport.id)
      app = await open({ path: entry.open, width: 420, height: 600, appearance })
    },
    async wait(target) {
      await app.clock.settle()
      await expect(locate(app, target)).toHaveCount(1)
    },
    async tap(target) {
      const control = locate(app, target)

      await expect(control).toHaveCount(1)
      await control.tap()
    },
    async fill(target, input) {
      if (input !== 'reportName') {
        throw Error('Unknown review input')
      }

      const control = locate(app, target)

      await expect(control).toHaveCount(1)
      await control.fill('Weekly activity')
    },
    async checkpoint({ id }) {
      await app.clock.settle()
      if (id === 'inspector.tweaks') {
        await app.clock.advance(2600)
        await expect(app.getByText('Updated Default format')).toHaveCount(0)
        await expect(app.getByRole('textbox', { name: 'Filter tweaks' })).toHaveCount(0)
      }

      if (id === 'inspector.actions') {
        await expect(app.getByRole('textbox', { name: 'Filter actions' })).toHaveCount(0)
      }

      if (id === 'inspector.form') {
        await expect(app.getByTestId('choice-trigger-Format')).toHaveText('CSV')
      }

      if (process.env.ONYXIA_CAPTURE_INSPECTOR === '1') {
        images.set(id, await app.screenshot(id + '-' + appearance))
      }
    },
  })

  await app.getByRole('button', { name: 'Clear logs' }).tap()
  await expect(app.getByText('No log records yet.')).toExist()
  await app.getByRole('tab', { name: 'Actions' }).tap()
  await app.getByRole('button', { name: 'Details' }).tap()

  const result = { Name: 'Weekly activity', Format: 'Markdown', Charts: true }

  await expect(app.getByText(JSON.stringify(result, null, 2))).toExist()

  await app.getByRole('tab', { name: 'Tweaks' }).tap()
  await app.getByRole('button', { name: 'Revert Default format' }).tap()
  await expect(app.getByTestId('choice-trigger-Default format')).toHaveText('PDF')
  await expect(app.getByRole('button', { name: 'Revert Default format' })).toHaveCount(0)

  // Keep the last good captures if the replay or result check fails.
  for (const [id, image] of images) {
    await Bun.write(`../artifacts/gallery/web/${appearance}/${id}.png`, Bun.file(image))
  }
}

test('DevTools Gallery retries a failed export in light mode', () => review('light'), {
  targets: ['web'],
})

test('DevTools Gallery retries a failed export in dark mode', () => review('dark'), {
  targets: ['web'],
})

test(
  'a change to the default format preserves an unfinished export until discard',
  async () => {
    const app = await open({ path: '/devtools-review', width: 380, height: 520 })
    const button = (name: string) => app.getByRole('button', { name })
    const tab = (name: string) => app.getByRole('tab', { name })
    const format = app.getByTestId('choice-trigger-Format')

    await tab('Actions').tap()
    await button('Configure Export report').tap()
    await app.getByRole('textbox', { name: 'Name' }).fill('Quarterly summary')
    await tab('Tweaks').tap()
    await app.getByRole('combobox', { name: 'Default format' }).tap()
    await app.getByRole('option', { name: 'CSV' }).tap()
    await expect(button('Revert Default format')).toExist()
    await tab('Actions').tap()
    await expect(format).toHaveText('PDF')
    await button('Run Export report').tap()
    await expect(app.getByText('Export service offline.')).toExist()
    await tab('Logs').tap()
    await expect(button('09:30:00 error: Quarterly summary: Export service offline.')).toExist()
    await tab('Actions').tap()
    await button('Discard draft').tap()
    await expect(format).toHaveText('CSV')
    await expect(button('Discard draft')).toHaveCount(0)
  },
  { targets: ['web'] },
)
