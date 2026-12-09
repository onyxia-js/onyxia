import { expect, open, test } from 'one/test'
import { waitForGridElement } from './data-grid.scenarios'

test('server pages retain selection and reset to page one when sorting or filtering', async () => {
  const app = await open('/data-grid-remote')
  const first = app.getByRole('checkbox', { name: 'Select Person 0001' })
  await waitForGridElement(app, first)
  await first.tap()
  await expect(app.getByText('1 selected')).toExist()
  await app.getByRole('button', { name: 'Next page' }).tap()
  await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 0011' }))
  await expect(first).toHaveCount(0)
  await expect(app.getByText('Page 2')).toExist()

  await app.getByRole('button', { name: 'Name' }).tap()
  await app.getByRole('button', { name: 'Name (ascending)' }).tap()
  await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 1200' }))
  await expect(app.getByText('Page 1')).toExist()
  await app.getByRole('textbox', { name: 'Search rows' }).fill('Person 0011')
  await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 0011' }))
  await expect(app.getByRole('checkbox', { name: 'Select Person 1200' })).toHaveCount(0)
  await expect(app.getByText('1 selected')).toExist()
  await app.getByRole('textbox', { name: 'Search rows' }).fill('')
  await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 1200' }))
  await app.getByRole('button', { name: 'Last page' }).tap()
  await expect(app.getByText('Page 120')).toExist()
  await waitForGridElement(app, first)
}, { targets: ['web'] })
