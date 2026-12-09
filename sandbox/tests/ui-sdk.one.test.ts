import { expect, open, test } from 'one/test'

test('UI SDK parts share state and respect One event handlers', async () => {
  const app = await open('/ui-sdk')
  const count = app.getByTestId('count')
  const increment = app.getByRole('button', { name: 'Increment' })
  await expect(count).toHaveText('Count 0')
  await increment.tap()
  await expect(count).toHaveText('Count 1')
  await expect(app.getByTestId('record')).toHaveText('BUTTON')
  await app.getByRole('button', { name: 'Lock controls' }).tap()
  await increment.tap()
  await expect(count).toHaveText('Count 1')
  await expect(app.getByTestId('mute')).toHaveText('Sound control disabled')
})

test('UI SDK toggle follows controlled state in a One app', async () => {
  const app = await open('/ui-sdk')
  await app.getByRole('button', { name: 'Mute' }).tap()
  await expect(app.getByRole('button', { name: 'Restore sound' })).toExist()
  await app.getByRole('button', { name: 'Reset mute' }).tap()
  await expect(app.getByRole('button', { name: 'Mute' })).toExist()
})
