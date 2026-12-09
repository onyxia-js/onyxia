import { expect, open, test } from 'one/test'

test('grid sorts, selects, and filters virtual rows', async () => {
  const app = await open('/data-grid')
  const sort = app.getByRole('button', { name: 'Name' })
  await expect(sort).toExist()
  await sort.tap()
  await expect(app.getByRole('button', { name: 'Name (ascending)' })).toExist()
  const alice = app.getByRole('checkbox', { name: 'Select Person 0001' })
  await alice.tap()
  await expect(app.getByText('1 selected')).toExist()
  await app.getByRole('textbox', { name: 'Search rows' }).fill('Person 1200')
  await expect(app.getByText('Person 1200')).toExist()
  await expect(alice).toHaveCount(0)
  await expect(app.getByText('1 selected')).toExist()
}, { targets: ['web', 'ios'] })

test('page selection preserves IDs from other pages', async () => {
  const app = await open('/data-grid')
  await app.getByRole('button', { name: 'Paginate rows' }).tap()
  await app.getByRole('checkbox', { name: 'Select current page' }).tap()
  await expect(app.getByText('25 selected')).toExist()
  await app.getByRole('button', { name: 'Next page' }).tap()
  await expect(app.getByText('Page 2')).toExist()
  await app.getByRole('checkbox', { name: 'Select current page' }).tap()
  await expect(app.getByText('50 selected')).toExist()
  await app.getByRole('button', { name: 'Clear selection' }).tap()
  await expect(app.getByText('0 selected')).toExist()
}, { targets: ['web', 'ios'] })
