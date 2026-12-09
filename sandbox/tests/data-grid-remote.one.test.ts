import { expect, open, test } from 'one/test'

test('server pages retain selection and reset to page one when sorting or filtering', async () => {
  const app = await open('/data-grid-remote')
  const first = app.getByRole('checkbox', { name: 'Select Person 0001' })
  await expect(first).toExist()
  await first.tap()
  await expect(app.getByText('1 selected')).toExist()
  await app.getByRole('button', { name: 'Next page' }).tap()
  await expect(app.getByRole('checkbox', { name: 'Select Person 0011' })).toExist()
  await expect(first).toHaveCount(0)
  await expect(app.getByText('Page 2')).toExist()

  await app.getByRole('button', { name: 'Name' }).tap()
  await app.getByRole('button', { name: 'Name (ascending)' }).tap()
  await expect(app.getByRole('checkbox', { name: 'Select Person 1200' })).toExist()
  await expect(app.getByText('Page 1')).toExist()
  await app.getByRole('textbox', { name: 'Search rows' }).fill('Person 0011')
  await expect(app.getByRole('checkbox', { name: 'Select Person 0011' })).toExist()
  await expect(app.getByRole('checkbox', { name: 'Select Person 1200' })).toHaveCount(0)
  await expect(app.getByText('1 selected')).toExist()
}, { targets: ['web'] })
