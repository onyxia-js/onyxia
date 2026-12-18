import { expect, open, test } from 'one/test'

test('compare Onyxia meters and edit the selected instance', async () => {
  const app = await open({ path: '/', width: 1160, height: 760 })
  await app.clock.settle()
  await app.getByText('Meter · Compare').tap()
  await app.clock.settle()
  await expect(app.getByText('Storage used')).toExist()
  await expect(app.getByText('Storage full')).toExist()
  await app.getByRole('button', { name: 'Inspect Storage' }).tap()
  await app.getByTestId('preview-field-value').fill('63')
  await app.clock.settle()
  await expect(app.getByText('63%')).toExist()
  await app.getByRole('button', { name: 'Inspect Adjustable' }).tap()
  await app.clock.settle()
  await expect(app.getByTestId('preview-field-Diameter')).toExist()
  await expect(app.getByText('63%')).toExist()
}, { targets: ['headless'] })

test('the macOS preview window shows both meter states', async () => {
  const app = await open('/')
  await app.getByText('Meter · Compare').tap()
  await app.getByRole('button', { name: 'Inspect Adjustable' }).tap()
  await expect(app.getByText('Storage used')).toExist()
  await expect(app.getByText('Storage full')).toExist()
}, { targets: ['macos'] })
