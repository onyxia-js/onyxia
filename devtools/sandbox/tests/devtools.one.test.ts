import { expect, open, test } from 'one/test'

test('editing a tweak can be reverted or saved for the preview', async () => {
  const app = await open({ path: '/devtools-preview', width: 600 })

  await app.getByRole('switch', { name: 'Slow animations' }).tap()
  await expect(app.getByTestId('editor-status')).toHaveText('1 unsaved change')
  await app.getByRole('button', { name: 'Revert Slow animations' }).tap()
  await expect(app.getByTestId('editor-status')).toHaveCount(0)
  await app.getByRole('switch', { name: 'Slow animations' }).tap()
  await app.getByRole('button', { name: 'Save in preview' }).tap()
  await expect(app.getByTestId('editor-status')).toHaveText('Saved in this preview')
})

test(
  'preview sessions keep independent tweak drafts and saved values',
  async () => {
    const app = await open({ path: '/devtools-preview', width: 328, height: 520 })
    const session = (platform: string) =>
      app.getByRole('button', { name: 'App session, ' + platform + ' One Sandbox' })

    await expect(session('Web')).toHaveText('One Sandbox · Web')
    await app.getByRole('switch', { name: 'Slow animations' }).tap()
    await app.getByRole('button', { name: 'App session, Web One Sandbox' }).tap()
    await app.getByRole('menuitem', { name: 'One Sandbox iOS' }).tap()
    await expect(session('iOS')).toHaveText('One Sandbox · iOS')
    await expect(app.getByTestId('editor-status')).toHaveCount(0)
    await app.getByRole('switch', { name: 'Slow animations' }).tap()
    await app.getByRole('button', { name: 'Save in preview' }).tap()
    await app.getByRole('button', { name: 'App session, iOS One Sandbox' }).tap()
    await app.getByRole('menuitem', { name: 'One Sandbox Web' }).tap()
    await expect(app.getByTestId('editor-status')).toHaveText('1 unsaved change')
    await app.getByRole('button', { name: 'Revert Slow animations' }).tap()
    await expect(app.getByTestId('editor-status')).toHaveCount(0)
  },
  { targets: ['web'] },
)

// Exercise popup menu selections in Chromium. The Stage driver does not activate these items.
test(
  'configured actions report results and write to the selected session log',
  async () => {
    const app = await open({ path: '/devtools-preview', width: 600 })

    await app.getByRole('tab', { name: 'Actions' }).tap()
    await app.getByText('Emit log message').tap()
    await app.getByRole('textbox', { name: 'Message' }).fill('DevTools smoke test')
    await app.getByRole('button', { name: 'Run action' }).tap()
    await expect(app.getByText('Succeeded')).toExist()
    await app.getByRole('button', { name: 'Details' }).tap()
    await expect(app.getByRole('region', { name: 'Emit log message result' })).toExist()
    await app.getByRole('tab', { name: 'Logs' }).tap()
    await app.getByRole('textbox', { name: 'Find in logs' }).fill('DevTools smoke test')
    await expect(app.getByText('DevTools smoke test')).toExist()
    await app.getByRole('button', { name: 'App session, Web One Sandbox' }).tap()
    await app.getByRole('menuitem', { name: 'One Sandbox iOS' }).tap()
    await expect(app.getByText('DevTools smoke test')).toHaveCount(0)
    await app.getByRole('button', { name: 'Clear logs' }).tap()
    await expect(app.getByText('No log records yet.')).toExist()
  },
  { targets: ['web'] },
)

test(
  'styles can inspect a different element and add a property',
  async () => {
    const app = await open({ path: '/devtools-preview', width: 600 })

    await app.getByRole('tab', { name: 'Styles' }).tap()
    await app.getByRole('button', { name: 'Pick element' }).tap()
    await app.getByRole('menuitem', { name: 'PrimaryButton button#continue' }).tap()
    await expect(app.getByText('PrimaryButton')).toExist()
    await app.getByRole('textbox', { name: 'Filter properties' }).fill('padding')
    await app.getByRole('button', { name: 'Add property' }).tap()
    await app.getByRole('textbox', { name: 'Property name' }).fill('padding')
    await app.getByRole('textbox', { name: 'Property value' }).fill('0')
    await expect(app.getByRole('button', { name: 'Update' })).toExist()
    await app.getByRole('button', { name: 'Cancel' }).tap()
    await app.getByRole('button', { name: 'Add property' }).tap()
    await app.getByRole('textbox', { name: 'Property name' }).fill('outline')
    await app.getByRole('textbox', { name: 'Property value' }).fill('none')
    await app.getByRole('button', { name: 'Add' }).tap()
    await expect(app.getByRole('textbox', { name: 'outline' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'narrow windows can switch panels directly from the rail',
  async () => {
    const app = await open({ path: '/devtools-preview', width: 380, height: 360 })

    await app.getByRole('tab', { name: 'Logs' }).tap()
    await app.getByRole('textbox', { name: 'Find in logs' }).fill('retained filter')
    await app.getByRole('tab', { name: 'Styles' }).tap()
    await expect(app.getByRole('button', { name: 'Pick element' })).toExist()
    await app.getByRole('tab', { name: 'Sessions' }).tap()
    await expect(app.getByRole('button', { name: 'One Sandbox Web' })).toHaveText('Web')
    await expect(app.getByRole('button', { name: 'One Sandbox iOS' })).toHaveText('iOS')
    await app.getByRole('button', { name: 'Diagnostics' }).tap()
    await expect(app.getByText('one:dev-server')).toExist()
    await app.getByRole('tab', { name: 'Logs' }).tap()
    await expect(app.getByText('No matching log records.')).toExist()
  },
  { targets: ['web'] },
)
