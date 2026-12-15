import { expect, open, test } from 'one/test'

test('command palette filters commands and runs the chosen action', async () => {
  const app = await open('/command-palette')
  await app.getByRole('button', { name: 'Open command palette' }).tap()
  await app.getByRole('combobox', { name: 'Search commands' }).fill('preferences')
  await expect(app.getByRole('option', { name: 'Create draft' })).toHaveCount(0)
  await app.getByRole('option', { name: 'Open settings' }).tap()
  await app.clock.settle()
  await expect(app.getByTestId('command-result')).toHaveText('Settings opened')
  await expect(app.getByRole('combobox', { name: 'Search commands' })).toHaveCount(0)
}, { targets: ['headless', 'web'] })

test('compact command palette dismisses on a pull without running a command', async () => {
  const app = await open({path:'/command-palette', width:390, height:844})
  await app.getByRole('button', { name: 'Open command palette' }).tap()
  await app.clock.settle()
  const panel = app.getByRole('dialog')
  await app.drag({locator:panel,x:40,y:18},{locator:panel,x:40,y:260},{durationMs:230})
  await app.clock.settle()
  await expect(panel).toHaveCount(0)
  await expect(app.getByTestId('command-result')).toHaveText('No command')
}, {targets:['headless']})
