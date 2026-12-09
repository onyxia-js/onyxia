import { expect, open, test } from 'one/test'

test('controls update from switch, native editor and select interactions', async () => {
  const app = await open({ path: '/controls', height: 1900 })
  await app.getByTestId('notifications').tap()
  await expect(app.getByTestId('notification-state')).toHaveText('Notifications off')
  await app.getByTestId('display-name').fill('Ada')
  await expect(app.getByTestId('name-value')).toHaveText('Ada')
  await app.getByRole('button', { name: 'Clear text' }).tap()
  await expect(app.getByTestId('name-value')).toHaveText('Name empty')
  await app.getByTestId('notes').fill('A draft')
  await expect(app.getByTestId('notes-length')).toHaveText('7 characters')
  await app.getByRole('button', { name: 'Move to Select an option' }).tap()
  await app.getByRole('option', { name: 'Later' }).tap()
  await expect(app.getByTestId('folder-value')).toHaveText('later')
}, { targets: ['headless', 'web'] })

test('controls filter multiple selections and switch panels', async () => {
  const app = await open({ path: '/controls', height: 1900 })
  await app.getByRole('button', { name: 'Tags Select an option' }).tap()
  await app.getByRole('searchbox', { name: 'Filter options' }).fill('Lat')
  await expect(app.getByRole('option', { name: 'Inbox New messages' })).toHaveCount(0)
  await app.getByRole('option', { name: 'Later' }).tap()
  await expect(app.getByTestId('tag-value')).toHaveText('later')
  await app.getByRole('tab', { name: 'History' }).tap()
  await expect(app.getByRole('tabpanel', { name: 'History' })).toHaveText('History panel')
}, { targets: ['headless', 'web'] })

test('controls retain focusable editor and switch semantics on native hosts', async () => {
  const app = await open('/controls')
  await app.getByTestId('notifications').tap()
  await expect(app.getByTestId('notification-state')).toHaveText('Notifications off')
  await app.getByTestId('display-name').fill('Ada')
  await expect(app.getByTestId('name-value')).toHaveText('Ada')
})

test('controls preserve dialog dismissal and menu actions', async () => {
  const app = await open('/controls-presentations')
  await app.getByRole('button', { name: 'Open preferences' }).tap()
  await expect(app.getByRole('textbox', { name: 'Project name' })).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.getByRole('button', { name: 'Actions' }).tap()
  await app.getByRole('menuitem', { name: 'Rename' }).tap()
  await expect(app.getByTestId('last-action')).toHaveText('Renamed')
}, { targets: ['web'] })
