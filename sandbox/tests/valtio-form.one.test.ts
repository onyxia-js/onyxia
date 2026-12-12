import { expect, open, test } from 'one/test'

test('profile form validates and saves a draft', async () => {
  const app = await open('/valtio-form')
  await app.getByRole('button', { name: 'Save profile' }).tap()
  await app.clock.settle()
  await expect(app.getByTestId('profile-error')).toHaveText('Enter a name.')
  await app.getByTestId('profile-name').fill('Ada')
  await expect(app.getByTestId('profile-dirty')).toHaveText('Unsaved changes')
  await app.getByRole('button', { name: 'Save profile' }).tap()
  await app.clock.settle()
  await expect(app.getByTestId('profile-saved')).toHaveText('Ada')
  await expect(app.getByTestId('profile-dirty')).toHaveText('No unsaved changes')
})
