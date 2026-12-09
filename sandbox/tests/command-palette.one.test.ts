import { expect, open, test } from 'one/test'

test('command palette filters commands and runs the chosen action', async () => {
  const app = await open('/command-palette')
  await app.getByRole('button', { name: 'Open command palette' }).tap()
  await app.getByRole('combobox', { name: 'Search commands' }).fill('preferences')
  await expect(app.getByRole('option', { name: 'Create draft' })).toHaveCount(0)
  await app.getByRole('option', { name: 'Open settings' }).tap()
  await expect(app.getByTestId('command-result')).toHaveText('Settings opened')
  await app.clock.settle()
  await expect(app.getByRole('combobox', { name: 'Search commands' })).toHaveCount(0)
}, { targets: ['headless', 'web'] })
