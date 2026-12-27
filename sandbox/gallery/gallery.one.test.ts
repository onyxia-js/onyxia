import { expect, open, test } from 'one/test'

test('button and switch update independent state', async () => {
  const app = await open('/?example=Interactions')
  await app.getByRole('button', { name: 'Add' }).tap()
  await expect(app.getByText('1 updates, notifications off')).toExist()
  await app.getByRole('switch', { name: 'Notifications' }).tap()
  await expect(app.getByText('1 updates, notifications on')).toExist()
})
