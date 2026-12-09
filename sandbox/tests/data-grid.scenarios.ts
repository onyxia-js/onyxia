import { expect, open, test } from 'one/test'

export function registerDataGridScenarios(stage = false) {
  const targets = stage ? ['headless'] as const : ['web', 'ios'] as const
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
    await expect(app.getByRole('checkbox', { name: 'Select Person 1200' })).toExist()
    await expect(alice).toHaveCount(0)
    await expect(app.getByText('1 selected')).toExist()
  }, { targets })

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
  }, { targets })

  test('remote feedback keeps the last rows visible and supports retry', async () => {
    const app = await open('/data-grid')
    const firstRow = app.getByRole('checkbox', { name: 'Select Person 0001' })
    await expect(firstRow).toExist()
    await app.getByRole('button', { name: 'Preview loading' }).tap()
    await expect(app.getByRole('button', { name: 'Preview request failure' })).toExist()
    if (!stage) await expect(app.getByText('Loading rows…')).toExist()
    await expect(firstRow).toExist()
    await app.getByRole('button', { name: 'Preview request failure' }).tap()
    await expect(app.getByRole('button', { name: 'Retry' })).toExist()
    if (!stage) await expect(app.getByText('Could not refresh people')).toExist()
    await expect(firstRow).toExist()
    await app.getByRole('button', { name: 'Retry' }).tap()
    await expect(app.getByRole('button', { name: 'Retry' })).toHaveCount(0)
    if (!stage) await expect(app.getByText('Could not refresh people')).toHaveCount(0)
    await expect(firstRow).toExist()
  }, { targets })

  test('pinned rows stay visible through sorting and filtering until unpinned', async () => {
    const app = await open('/data-grid')
    const person = app.getByRole('checkbox', { name: 'Select Person 0001' })
    if (stage) {
      const grid = app.getByRole('grid', { name: 'People' })
      await app.swipe({ locator: grid, x: 365, y: 25 }, { locator: grid, x: 30, y: 25 })
      await app.clock.advance(600)
    }
    await app.getByRole('button', { name: 'Pin Person 0001 to top' }).tap()
    await expect(app.getByRole('button', { name: 'Unpin Person 0001' })).toExist()
    await expect(person).toHaveCount(1)
    await app.getByRole('button', { name: 'Name' }).tap()
    await app.getByRole('button', { name: 'Name (ascending)' }).tap()
    await expect(app.getByRole('button', { name: 'Name (descending)' })).toExist()
    await expect(person).toHaveCount(1)
    await app.getByRole('textbox', { name: 'Search rows' }).fill('Person 1200')
    await expect(app.getByRole('checkbox', { name: 'Select Person 1200' })).toExist()
    await expect(person).toHaveCount(1)
    await app.getByRole('button', { name: 'Unpin Person 0001' }).tap()
    await expect(person).toHaveCount(0)
  }, { targets })

  test('scrolls to an unmounted row by stable ID', async () => {
    const app = await open('/data-grid')
    const lastRow = app.getByRole('checkbox', { name: 'Select Person 1200' })
    await expect(lastRow).toHaveCount(0)
    await app.getByRole('button', { name: 'Jump to Person 1200' }).tap()
    if (stage) await app.clock.advance(600)
    await expect(lastRow).toExist()
  }, { targets })

  test('a custom numeric filter preserves header sorting and resets pagination', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Paginate rows' }).tap()
    await app.getByRole('button', { name: 'Next page' }).tap()
    await expect(app.getByText('Page 2')).toExist()
    await app.getByRole('textbox', { name: 'Minimum points' }).fill('1199')
    await expect(app.getByText('Page 1')).toExist()
    await expect(app.getByRole('checkbox', { name: 'Select Person 1199' })).toExist()
    await expect(app.getByRole('checkbox', { name: 'Select Person 0001' })).toHaveCount(0)
    await app.getByRole('button', { name: 'Points' }).tap()
    await expect(app.getByRole('button', { name: 'Points (descending)' })).toExist()
  }, { targets })

  test('right-to-left layout exposes logical pinning on the right', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Right-to-left layout' }).tap()
    await app.getByRole('button', { name: 'Column settings' }).tap()
    await app.getByRole('button', { name: 'Pin name right' }).tap()
    await expect(app.getByRole('checkbox', { name: 'Select Person 0001' })).toHaveCount(1)
    await expect(app.getByRole('button', { name: 'Name' })).toExist()
  }, { targets })
}
