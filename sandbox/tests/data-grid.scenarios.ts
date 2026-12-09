import { expect, open, test } from 'one/test'

type GridTestApp = Awaited<ReturnType<typeof open>>

export async function waitForGridElement(app: GridTestApp, locator: ReturnType<GridTestApp['getByRole']>) {
  for (let frame = 0; frame < 20 && (await locator.count()) === 0; frame++) {
    await app.clock.advance(100)
  }
  await expect(locator).toExist()
}

export function registerDataGridScenarios(stage = false) {
  const targets = stage ? ['headless'] as const : ['web', 'ios'] as const
  test('grid sorts, selects, and filters virtual rows', async () => {
    const app = await open('/data-grid')
    const sort = app.getByRole('button', { name: 'Name' })
    await waitForGridElement(app, sort)
    await sort.tap()
    await expect(app.getByRole('button', { name: 'Name (ascending)' })).toExist()
    const alice = app.getByRole('checkbox', { name: 'Select Person 0001' })
    await alice.tap()
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('1 selected')
    await app.getByRole('textbox', { name: 'Search rows' }).fill('Person 1200')
    await expect(app.getByRole('checkbox', { name: 'Select Person 1200' })).toExist()
    await expect(alice).toHaveCount(0)
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('1 selected')
  }, { targets })

  for (const mode of ['search-facet', 'custom-facet']) {
    test(`the ${mode} picker narrows choices before applying a selection`, async () => {
      const app = await open(`/data-grid?${mode}`)
      const filter = app.getByRole('button', { name: 'Filter name' })
      await waitForGridElement(app, filter)
      await filter.tap()
      const search = app.getByRole('textbox', { name: 'Search name choices' })
      await waitForGridElement(app, search)
      await search.fill('Person 0031')
      const choice = app.getByRole('checkbox', { name: 'Person 0031 (1)' })
      await waitForGridElement(app, choice)
      await choice.tap()
      await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 0031' }))
      await expect(app.getByRole('checkbox', { name: 'Select Person 0001' })).toHaveCount(0)
      await search.fill('Person 003')
      await app.getByRole('button', { name: 'Select matching choices' }).tap()
      const anotherMatch = app.getByRole('checkbox', { name: 'Select Person 0030' })
      await waitForGridElement(app, anotherMatch)
      await search.fill('Person 0030')
      await app.getByRole('button', { name: 'Clear matching choices' }).tap()
      await expect(anotherMatch).toHaveCount(0)
      await expect(app.getByRole('checkbox', { name: 'Select Person 0031' })).toExist()
    }, { targets })
  }

  for (const mode of ['range-filter', 'custom-range-filter']) {
    test(`the ${mode} applies both numeric bounds`, async () => {
      const app = await open(`/data-grid?${mode}`)
      const minimum = app.getByRole('textbox', { name: 'Minimum points' })
      const maximum = app.getByRole('textbox', { name: 'Maximum points' })

      await waitForGridElement(app, minimum)
      await minimum.fill('20')
      const clear = app.getByRole('button', { name: 'Clear filters' })
      await waitForGridElement(app, clear)
      await clear.tap()
      await expect(clear).toHaveCount(0)
      await minimum.fill('20')
      await maximum.fill('22')
      await app.getByRole('button', { name: 'Apply points filter' }).tap()
      await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 0020' }))
      await expect(app.getByRole('checkbox', { name: 'Select Person 0022' })).toExist()
      await expect(app.getByRole('checkbox', { name: 'Select Person 0023' })).toHaveCount(0)
    }, { targets })
  }

  test('the built-in date filter includes a leap day', async () => {
    const app = await open('/data-grid?date-filter')
    const start = app.getByRole('textbox', { name: 'Start date for date' })
    const end = app.getByRole('textbox', { name: 'End date for date' })

    await waitForGridElement(app, start)
    await start.fill('2024-02-28')
    await end.fill('2024-02-29')
    await app.getByRole('button', { name: 'Apply date filter' }).tap()
    await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 0029' }))
    await expect(app.getByRole('checkbox', { name: 'Select Person 0028' })).toExist()
    await expect(app.getByRole('checkbox', { name: 'Select Person 0027' })).toHaveCount(0)
  }, { targets })

  if (stage) test('a saved boolean filter restores false as an active value', async () => {
    const app = await open({
      path: '/data-grid?boolean-filter&saved-query&active-filters',
      storage: {
        'sandbox.people-query': JSON.stringify({
          version: 1,
          query: {
            sorting: [],
            columnFilters: [{ id: 'reviewed', value: false }],
            pagination: { pageIndex: 0, pageSize: 25 },
          },
        }),
      },
    })

    const restore = app.getByRole('button', { name: 'Restore query' })
    await waitForGridElement(app, restore)
    await restore.tap()
    await waitForGridElement(app, app.getByRole('button', { name: 'Clear Reviewed filter' }))
    await expect(app.getByRole('checkbox', { name: 'Select Person 0001' })).toExist()
    await expect(app.getByRole('checkbox', { name: 'Select Person 0002' })).toHaveCount(0)
  }, { targets })

  test('a saved query restores the search after it changes', async () => {
    const app = await open('/data-grid?saved-query')
    const save = app.getByRole('button', { name: 'Save query' })
    const search = app.getByRole('textbox', { name: 'Search rows' })
    const status = app.getByTestId('saved-query-status')

    await waitForGridElement(app, save)
    await search.fill('Person 1200')
    await save.tap()
    await expect(status).toHaveText('Saved query')
    await search.fill('Person 0001')
    await app.getByRole('button', { name: 'Restore query' }).tap()
    await expect(status).toHaveText('Restored saved query')
    await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 1200' }))
    await app.getByRole('button', { name: 'Forget saved query' }).tap()
    await expect(status).toHaveText('Forgot saved query')
  }, { targets })

  test('clearing search preserves an applied column filter', async () => {
    const app = await open('/data-grid')
    const search = app.getByRole('textbox', { name: 'Search rows' })
    const minimum = app.getByRole('textbox', { name: 'Minimum points' })

    await waitForGridElement(app, minimum)
    await minimum.fill('20')
    await search.fill('Person 1200')
    await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 1200' }))
    await app.getByRole('button', { name: 'Clear search' }).tap()
    await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 0020' }))
    await expect(app.getByRole('checkbox', { name: 'Select Person 0001' })).toHaveCount(0)
  }, { targets })

  test('clearing a no-match search restores rows and keeps selection', async () => {
    const app = await open('/data-grid')
    const first = app.getByRole('checkbox', { name: 'Select Person 0001' })
    await waitForGridElement(app, first)
    await first.tap()
    await app.getByRole('textbox', { name: 'Search rows' }).fill('No such person')
    const clear = app.getByRole('button', { name: 'Clear filters' })
    await waitForGridElement(app, clear)
    await clear.tap()
    await waitForGridElement(app, first)
    await expect(clear).toHaveCount(0)
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('1 selected')
  }, { targets })

  test('page selection preserves IDs from other pages', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Paginate rows' }).tap()
    await app.getByRole('checkbox', { name: 'Select current page' }).tap()
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('25 selected')
    await app.getByRole('button', { name: 'Next page' }).tap()
    await expect(app.getByTestId('data-grid-page')).toHaveText('Page 2')
    await app.getByRole('checkbox', { name: 'Select current page' }).tap()
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('50 selected')
    await app.getByRole('button', { name: 'Clear selection in this view' }).tap()
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('25 selected')
    await app.getByRole('button', { name: 'Previous page' }).tap()
    await expect(app.getByTestId('data-grid-page')).toHaveText('Page 1')
    await app.getByRole('button', { name: 'Clear selection' }).tap()
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('0 selected')
  }, { targets })

  test('remote feedback keeps the last rows visible and supports retry', async () => {
    const app = await open('/data-grid')
    const firstRow = app.getByRole('checkbox', { name: 'Select Person 0001' })
    await waitForGridElement(app, firstRow)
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

  test('refresh keeps selected rows visible and safely retries a failure', async () => {
    const app = await open('/data-grid-refresh')
    const first = app.getByRole('checkbox', { name: 'Select Person 0001' })

    await first.tap()
    await app.getByRole('button', { name: 'Refresh rows' }).tap()
    await expect(app.getByRole('button', { name: 'Refreshing rows…' })).toExist()
    await expect(first).toExist()
    await app.clock.advance(600)
    await app.getByRole('button', { name: 'Retry' }).tap()
    await app.clock.advance(600)
    await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Updated person' }))
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('1 selected')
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
    await app.getByRole('button', { name: 'Pin Person 0001 to bottom' }).tap()
    await expect(app.getByRole('button', { name: 'Pin Person 0001 to top' })).toExist()
    await expect(person).toHaveCount(1)
    await app.getByRole('button', { name: 'Unpin Person 0001' }).tap()
    await expect(person).toHaveCount(0)
  }, { targets })

  test('saved row pins restore after clearing them and filtering the body', async () => {
    const app = await open('/data-grid?save-pins')
    const person = app.getByRole('checkbox', { name: 'Select Person 0001' })
    const unpin = app.getByRole('button', { name: 'Unpin Person 0001' })
    if (stage) {
      const grid = app.getByRole('grid', { name: 'People' })
      await app.swipe({ locator: grid, x: 365, y: 25 }, { locator: grid, x: 30, y: 25 })
      await app.clock.advance(600)
    }
    await app.getByRole('button', { name: 'Pin Person 0001 to top' }).tap()
    await waitForGridElement(app, unpin)
    await app.getByRole('button', { name: 'Save row pins' }).tap()
    await unpin.tap()
    await app.getByRole('textbox', { name: 'Search rows' }).fill('Person 1200')
    const match = app.getByRole('checkbox', { name: 'Select Person 1200' })
    await waitForGridElement(app, match)
    await expect(person).toHaveCount(0)
    await app.getByRole('button', { name: 'Restore row pins' }).tap()
    await waitForGridElement(app, unpin)
    await expect(person).toHaveCount(1)
    await expect(match).toHaveCount(1)
  }, { targets })

  test('scrolls to an unmounted row by stable ID', async () => {
    const app = await open('/data-grid')
    const lastRow = app.getByRole('checkbox', { name: 'Select Person 1200' })
    await expect(lastRow).toHaveCount(0)
    await app.getByRole('button', { name: 'Jump to Person 1200' }).tap()
    if (stage) await app.clock.advance(600)
    await expect(lastRow).toExist()
  }, { targets })

  test('sorting and filtering reveal the first row in the new virtual window', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Paginate rows' }).tap()
    const jump = app.getByRole('button', { name: 'Jump to last row on page' })
    const position = app.getByTestId('grid-page-first-visible')
    await jump.tap()
    if (stage) await app.clock.advance(300)
    expect(Number((await position.text()).split(': ').at(-1)) > 1).toBe(true)
    await app.getByRole('button', { name: 'Points' }).tap()
    await expect(app.getByRole('button', { name: 'Points (descending)' })).toExist()
    if (stage) await app.clock.advance(300)
    await expect(position).toHaveText('First visible row on page: 1')
    await jump.tap()
    if (stage) await app.clock.advance(300)
    expect(Number((await position.text()).split(': ').at(-1)) > 1).toBe(true)
    await app.getByRole('textbox', { name: 'Search rows' }).fill('Person 0')
    if (stage) await app.clock.advance(300)
    await expect(position).toHaveText('First visible row on page: 1')
  }, { targets })

  test('a custom numeric filter preserves header sorting and resets pagination', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Paginate rows' }).tap()
    await app.getByRole('button', { name: 'Next page' }).tap()
    await expect(app.getByTestId('data-grid-page')).toHaveText('Page 2')
    await app.getByRole('textbox', { name: 'Minimum points' }).fill('1199')
    await expect(app.getByTestId('data-grid-page')).toHaveText('Page 1')
    await expect(app.getByRole('checkbox', { name: 'Select Person 1199' })).toExist()
    await expect(app.getByRole('checkbox', { name: 'Select Person 0001' })).toHaveCount(0)
    await app.getByRole('button', { name: 'Points' }).tap()
    await expect(app.getByRole('button', { name: 'Points (descending)' })).toExist()
  }, { targets })

  test('counted facets filter the displayed rows', async () => {
    const app = await open('/data-grid')
    if (stage) {
      const grid = app.getByRole('grid', { name: 'People' })
      await app.swipe({ locator: grid, x: 360, y: 22 }, { locator: grid, x: 190, y: 22 })
      await app.clock.advance(400)
    }
    await app.getByRole('button', { name: 'Filter team' }).tap()
    const engineering = app.getByRole('checkbox', { name: 'Engineering (400)' })
    await waitForGridElement(app, engineering)
    await engineering.tap()
    const first = app.getByRole('checkbox', { name: 'Select Person 0001' })
    await expect(first).toHaveCount(0)
    await engineering.tap()
    await waitForGridElement(app, first)
  }, { targets })

  test('a tree restores saved open branches after collapsing them', async () => {
    const app = await open('/data-grid-tree?save-expansion')
    const launch = app.getByRole('button', { name: 'Expand Launch (2)' })
    const review = app.getByTestId('project-review')

    await waitForGridElement(app, launch)
    await launch.tap()
    await app.getByRole('button', { name: 'Expand Website (1)' }).tap()
    await app.getByRole('button', { name: 'Save open branches' }).tap()
    await app.getByRole('button', { name: 'Collapse Launch (2)' }).tap()
    await expect(review).toHaveCount(0)
    await app.getByRole('button', { name: 'Restore open branches' }).tap()
    await waitForGridElement(app, review)
  }, { targets })

  test('revealing a loaded tree record opens all collapsed ancestors', async () => {
    const app = await open('/data-grid-tree?reveal-branch')
    const reveal = app.getByRole('button', { name: 'Go to Accessibility review' })
    const review = app.getByTestId('project-review')

    await waitForGridElement(app, reveal)
    await expect(review).toHaveCount(0)
    await reveal.tap()
    await waitForGridElement(app, review)
    await expect(app.getByRole('button', { name: 'Expand Archive' })).toExist()
  }, { targets })

  test('expands and collapses nested records through treegrid disclosure', async () => {
    const app = await open('/data-grid-tree')
    const launch = app.getByRole('button', { name: 'Expand Launch (2)' })
    const website = app.getByRole('button', { name: 'Expand Website (1)' })
    const review = app.getByTestId('project-review')

    await expect(website).toHaveCount(0)
    await launch.tap()
    await website.tap()
    await waitForGridElement(app, app.getByRole('button', { name: 'Collapse Website (1)' }))
    await waitForGridElement(app, review)
    await app.getByRole('button', { name: 'Collapse Launch (2)' }).tap()
    await expect(review).toHaveCount(0)
    await expect(website).toHaveCount(0)
  }, { targets })

  test('retries an app-owned lazy tree branch after a failed load', async () => {
    const app = await open('/data-grid-tree')
    const archive = app.getByRole('button', { name: 'Expand Archive' })
    const loading = app.getByTestId('archive-loading')
    const error = app.getByTestId('archive-load-error')

    await archive.tap()
    await expect(loading).toExist()
    await app.getByRole('button', { name: 'Collapse Archive' }).tap()
    await app.clock.advance(450)
    await expect(error).toHaveCount(0)
    await archive.tap()
    await expect(loading).toExist()
    await app.clock.advance(450)
    await expect(error).toExist()
    await app.getByRole('button', { name: 'Retry archive' }).tap()
    await app.clock.advance(450)
    await waitForGridElement(app, app.getByTestId('project-handoff'))
    await expect(error).toHaveCount(0)
  }, { targets })

  test('groups rows and opens and closes the named group', async () => {
    const app = await open('/data-grid')
    const first = app.getByRole('checkbox', { name: 'Select Person 0001' })
    await waitForGridElement(app, first)
    await app.getByRole('button', { name: 'Column settings' }).tap()
    await expect(app.getByTestId('people-column-settings')).toExist()
    await app.getByRole('button', { name: 'Group team' }).tap()
    await app.getByRole('button', { name: 'Column settings' }).tap()
    const expand = app.getByRole('button', { name: 'Expand Design (400)' })
    await waitForGridElement(app, expand)
    await expect(app.getByRole('checkbox', { name: 'Select Design' })).toExist()
    await expect(first).toHaveCount(0)
    await expand.tap()
    await waitForGridElement(app, first)
    const collapse = app.getByRole('button', { name: 'Collapse Design (400)' })
    await collapse.tap()
    await waitForGridElement(app, expand)
    await expect(first).toHaveCount(0)
    await app.getByRole('button', { name: 'Column settings' }).tap()
    await app.getByRole('button', { name: 'Expand all' }).tap()
    await waitForGridElement(app, first)
    await app.getByRole('button', { name: 'Collapse all' }).tap()
    await expect(first).toHaveCount(0)
  }, { targets })

  test('right-to-left layout exposes logical pinning on the right', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Right-to-left layout' }).tap()
    await app.getByRole('button', { name: 'Column settings' }).tap()
    await app.getByRole('button', { name: 'Pin name right' }).tap()
    await expect(app.getByRole('checkbox', { name: 'Select Person 0001' })).toHaveCount(1)
    await expect(app.getByRole('button', { name: 'Name' })).toExist()
  }, { targets })
  test('bulk actions receive all selected IDs across pages and filters', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Paginate rows' }).tap()
    const selectPage = app.getByRole('checkbox', { name: 'Select current page' })
    await selectPage.tap()
    await app.getByRole('button', { name: 'Next page' }).tap()
    await selectPage.tap()
    await app.getByRole('textbox', { name: 'Search rows' }).fill('Person 1200')
    await app.getByRole('button', { name: 'Inspect selection' }).tap()
    await expect(app.getByText('Inspected 50 selected records')).toExist()
  }, { targets })
  test('app-owned row actions coexist with the default pin controls', async () => {
    const app = await open('/data-grid')
    if (stage) {
      const grid = app.getByRole('grid', { name: 'People' })
      await app.swipe({ locator: grid, x: 365, y: 25 }, { locator: grid, x: 30, y: 25 })
      await app.clock.advance(600)
    }
    await app.getByRole('button', { name: 'Inspect Person 0001' }).tap()
    await waitForGridElement(app, app.getByText('Inspected Person 0001'))
    await expect(app.getByRole('button', { name: 'Pin Person 0001 to top' })).toExist()
  }, { targets })
  test('column settings resize without a drag', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Column settings' }).tap()
    await app.getByRole('button', { name: 'Widen name, current width 260 pixels' }).tap()
    await expect(app.getByRole('button', { name: 'Narrow name, current width 270 pixels' })).toExist()
    await app.getByRole('button', { name: 'Narrow name, current width 270 pixels' }).tap()
    await expect(app.getByRole('button', { name: 'Widen name, current width 260 pixels' })).toExist()
    await app.getByRole('button', { name: 'Widen name, current width 260 pixels' }).tap()
    await app.getByRole('button', { name: 'Reset name width' }).tap()
    await expect(app.getByRole('button', { name: 'Widen name, current width 260 pixels' })).toExist()
    await app.getByRole('textbox', { name: 'Width of name in pixels' }).fill('212')
    await app.getByRole('button', { name: 'Apply name width' }).tap()
    await expect(app.getByRole('button', { name: 'Widen name, current width 212 pixels' })).toExist()
  }, { targets })
  if (stage) test('restores and clears preferences from the modeled storage service', async () => {
    const app = await open({
      path: '/data-grid-layout',
      storage: {
        'sandbox.people-column-layout': JSON.stringify({
          version: 1,
          layout: {
            columnOrder: ['points', 'team', 'name'],
            columnVisibility: { team: false },
            columnSizing: { name: 190 },
            columnPinning: { start: [], end: ['name'] },
          },
        }),
      },
    })

    await expect(app.getByRole('button', { name: 'Team' })).toHaveCount(0)
    await expect(app.getByRole('button', { name: 'Widen name, current width 190 pixels' })).toExist()
    await app.getByRole('button', { name: 'Reset columns' }).tap()
    await expect(app.getByRole('button', { name: 'Widen name, current width 160 pixels' })).toExist()
    await app.getByRole('button', { name: 'Forget saved layout' }).tap()
    await expect(app.getByRole('button', { name: 'Team' })).toExist()
    await expect(app.getByTestId('column-layout-status')).toHaveText('Restored default column layout')
  }, { targets })

  test('jumping to a column brings its controls into reach', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Jump to Points column' }).tap()
    if (stage) await app.clock.advance(300)
    await app.getByRole('button', { name: 'Points' }).tap()
    await expect(app.getByRole('button', { name: 'Points (descending)' })).toExist()
  }, { targets })
  test('exact row measurement reaches the last variable-height row', async () => {
    const app = await open('/data-grid-variable')
    const lastRow = app.getByRole('checkbox', { name: 'Select Person 0120' })
    await expect(lastRow).toHaveCount(0)
    await app.getByRole('button', { name: 'Jump to end of people' }).tap()
    const range = app.getByTestId('variable-grid-visible-range')
    const isAtEnd = async () => Number((await range.text()).split(' ').at(-1)) > 100
    for (let frame = 0; frame < 20 && !(await isAtEnd()); frame++) {
      await app.clock.advance(100)
    }
    await expect(lastRow).toExist()
    expect(await isAtEnd()).toBe(true)
  }, { targets })
  test('expanded row details survive a round trip through the virtual window', async () => {
    const app = await open('/data-grid-variable')
    const detail = app.getByRole('button', { name: 'Details for Person 0001' })
    const panel = app.getByRole('region', { name: 'Details for Person 0001' })
    await waitForGridElement(app, detail)
    await detail.tap()
    await expect(panel).toExist()
    await detail.tap()
    await expect(panel).toHaveCount(0)
    await detail.tap()
    await expect(panel).toExist()
    await app.getByRole('button', { name: 'Jump to end of people' }).tap()
    await waitForGridElement(app, app.getByRole('checkbox', { name: 'Select Person 0120' }))
    const range = app.getByTestId('variable-grid-visible-range')
    const isAtEnd = async () => Number((await range.text()).split(' ').at(-1)) > 100
    for (let frame = 0; frame < 20 && !(await isAtEnd()); frame++) {
      await app.clock.advance(100)
    }
    expect(await isAtEnd()).toBe(true)
    await app.getByRole('button', { name: 'Jump to start of people' }).tap()
    for (let frame = 0; frame < 20 && !(await range.text()).endsWith('row 1'); frame++) {
      await app.clock.advance(100)
    }
    await expect(range).toHaveText('First visible body row 1')
    if (stage) await app.clock.advance(500)
    await waitForGridElement(app, panel)
    await detail.tap()
    await expect(panel).toHaveCount(0)
  }, { targets })

  test('sort controls add a secondary sort and remove it independently', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Sort columns' }).tap()
    await app.getByRole('button', { name: 'Sort Team ascending' }).tap()
    await app.getByRole('button', { name: 'Sort Name descending' }).tap()
    await expect(app.getByText('Team (priority 1)')).toExist()
    await expect(app.getByText('Name (priority 2)')).toExist()
    await app.getByRole('button', { name: 'Sort Name descending' }).tap()
    await expect(app.getByText('Name (priority 2)')).toExist()
    await app.getByRole('button', { name: 'Move Name sort earlier' }).tap()
    await expect(app.getByText('Name (priority 1)')).toExist()
    await expect(app.getByText('Team (priority 2)')).toExist()
    await app.getByRole('button', { name: 'Remove Name sort' }).tap()
    await expect(app.getByText('Name (priority 2)')).toHaveCount(0)
    await expect(app.getByText('Team (priority 1)')).toExist()
  }, { targets })
  test('custom sort disclosure keeps the applied sort after dismissing', async () => {
    const app = await open('/data-grid?custom-sort-panel')
    const trigger = app.getByRole('button', { name: 'Sort columns' })
    await waitForGridElement(app, trigger)
    await trigger.tap()
    await app.getByRole('button', { name: 'Sort Name descending' }).tap()
    await app.getByRole('button', { name: 'Close sort panel' }).tap()
    await expect(app.getByRole('button', { name: 'Sort Name descending' })).toHaveCount(0)
    await waitForGridElement(app, app.getByRole('button', { name: 'Name (descending)' }))
  }, { targets })

  test('sort controls can apply and remove a group sort', async () => {
    const app = await open('/data-grid?sortable-group')
    await app.getByRole('button', { name: 'Group column headers' }).tap()
    await app.getByRole('button', { name: 'Sort columns' }).tap()
    await app.getByRole('button', { name: 'Sort Identity descending' }).tap()
    const sorted = app.getByRole('button', { name: 'Identity (descending)' })
    await expect(sorted).toExist()
    await app.getByRole('button', { name: 'Remove Identity sort' }).tap()
    await expect(sorted).toHaveCount(0)
  }, { targets })

  test('a nested header splits when one of its child columns is pinned', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Group column headers' }).tap()
    const group = app.getByRole('columnheader', { name: 'Identity' })
    await expect(group).toHaveCount(1)
    await app.getByRole('button', { name: 'Column settings' }).tap()
    await app.getByRole('button', { name: 'Pin name left' }).tap()
    await expect(group).toHaveCount(2)
    await app.getByRole('button', { name: 'Hide team' }).tap()
    await expect(group).toHaveCount(1)
  }, { targets })
  test('manual row order follows the app response', async () => {
    const app = await open('/data-grid-edit')
    const earlier = app.getByRole('button', { name: 'Move Person 0001 earlier' })
    const later = app.getByRole('button', { name: 'Move Person 0001 later' })
    await waitForGridElement(app, later)
    const move = app.getByTestId('people-move-announcement')
    await later.tap()
    await expect(move).toHaveText('Moved Person 0001 to position 2')
    await earlier.tap()
    await expect(move).toHaveText('Moved Person 0001 to position 1')
  }, { targets })

  test('drags a grid row through the shared sortable viewport', async () => {
    const app = await open('/data-grid-reorder')
    const handle = app.getByRole('button', { name: 'Drag Person 0001' })
    await waitForGridElement(app, handle)
    await app.drag({ locator: handle }, { locator: handle, x: 16, y: 70 })
    await app.clock.settle()
    await expect(app.getByTestId('grid-drag-announcement')).toHaveText(
      'Moved Person 0001 to position 2 with pointer',
    )
  }, { targets })

  if (stage) test('dragging at the grid edge scrolls beyond the mounted row window', async () => {
    const app = await open('/data-grid-reorder')
    const source = app.getByRole('button', { name: 'Drag Person 0001' })
    const offscreen = app.getByRole('button', { name: 'Drag Person 0015' })
    const edge = { locator: source, x: 16, y: 325 }

    await expect(offscreen).toHaveCount(0)
    await app.touch([
      { phase: 'down', atMs: 0, point: { locator: source } },
      { phase: 'move', atMs: 150, point: edge },
      { phase: 'up', atMs: 1450, point: edge },
    ])
    await app.clock.settle()

    const text = await app.getByTestId('grid-drag-announcement').text()
    const position = Number(/position (\d+) with pointer/.exec(text ?? '')?.[1])

    expect(position >= 15).toBe(true)
    await expect(source).toExist()
  }, { targets })

  if (stage) test('touch drag cannot move a grid row across a protected position', async () => {
    const app = await open('/data-grid-reorder')
    await app.getByRole('button', { name: 'Keep Person 0002 in place' }).tap()
    await app.getByRole('button', { name: 'Move Person 0003 later' }).tap()
    const status = app.getByTestId('grid-drag-announcement')
    const message = 'Moved Person 0003 to position 4 with action'
    await expect(status).toHaveText(message)

    const handle = app.getByRole('button', { name: 'Drag Person 0001' })
    await app.drag({ locator: handle }, { locator: handle, x: 16, y: 125 })
    await app.clock.settle()
    await expect(status).toHaveText(message)
  }, { targets })

  test('the headless grid renders custom rows and controls with the shared model', async () => {
    const app = await open('/data-grid-headless')
    await app.getByRole('button', { name: 'Name' }).tap()
    await expect(app.getByRole('button', { name: 'Name (ascending)' })).toExist()
    await app.getByRole('button', { name: 'Inspect Person 0001' }).tap()
    await expect(app.getByText('Inspected Person 0001')).toExist()
  }, { targets })

  test('a cell draft survives virtualization and can be corrected after a failed save', async () => {
    const app = await open('/data-grid-edit')
    await app.getByRole('button', { name: 'Edit Person 0001' }).tap()
    await app.getByRole('textbox', { name: 'Draft name' }).fill('x')
    await app.getByRole('button', { name: 'Jump to last person' }).tap()
    if (stage) await app.clock.advance(300)
    await expect(app.getByRole('button', { name: 'Edit Person 0120' })).toExist()
    if (!stage) await expect(app.getByRole('textbox', { name: 'Draft name' })).toHaveCount(0)
    await app.getByRole('button', { name: 'Jump to first person' }).tap()
    if (stage) await app.clock.advance(300)
    await app.getByRole('button', { name: 'Save name' }).tap()
    await app.clock.settle()
    await expect(app.getByTestId('name-edit-error')).toHaveText('Enter at least two characters')
    await app.getByRole('textbox', { name: 'Draft name' }).fill('Ada revised')
    await app.getByRole('button', { name: 'Save name' }).tap()
    await app.clock.advance(650)
    await expect(app.getByRole('button', { name: 'Edit Ada revised' })).toExist()
  }, { targets })
  test('canceling a save leaves a newer edit intact', async () => {
    const app = await open('/data-grid-edit')
    await app.getByRole('button', { name: 'Edit Person 0001' }).tap()
    await app.getByRole('textbox', { name: 'Draft name' }).fill('Canceled name')
    await app.getByRole('button', { name: 'Save name' }).tap()
    await app.getByRole('button', { name: 'Cancel edit' }).tap()
    await app.getByRole('button', { name: 'Edit Person 0002' }).tap()
    await app.clock.advance(650)
    await expect(app.getByRole('textbox', { name: 'Draft name' })).toExist()
    await expect(app.getByRole('button', { name: 'Edit Person 0001' })).toExist()
  }, { targets })
  test('reverting a cell edit removes its unsaved status', async () => {
    const app = await open('/data-grid-edit?dirty-edit')
    const edit = app.getByRole('button', { name: 'Edit Person 0001' })
    const status = app.getByTestId('unsaved-edit')

    await waitForGridElement(app, edit)
    await edit.tap()
    await expect(status).toHaveCount(0)
    const draft = app.getByRole('textbox', { name: 'Draft name' })
    await draft.fill('Updated person')
    await waitForGridElement(app, status)
    await draft.fill('Person 0001')
    await expect(status).toHaveCount(0)
  }, { targets })

  test('cancel settles the caller while the save handler is still pending', async () => {
    const app = await open('/data-grid-edit?save-result')
    const edit = app.getByRole('button', { name: 'Edit Person 0001' })

    await waitForGridElement(app, edit)
    await edit.tap()
    await app.getByRole('button', { name: 'Save name' }).tap()
    const result = app.getByTestId('edit-save-result')
    await waitForGridElement(app, result)
    await expect(result).toHaveText('Waiting for save')
    await app.getByRole('button', { name: 'Cancel edit' }).tap()
    await app.clock.advance(50)
    await expect(result).toHaveText('Save ended without applying')
    await expect(edit).toExist()
  }, { targets })

  test('localized controls preserve selection, sorting, and pagination behavior', async () => {
    const app = await open('/data-grid-locale')
    await app.getByRole('checkbox', { name: 'Seleccionar Person 0001' }).tap()
    await expect(app.getByTestId('data-grid-selection-count')).toHaveText('1 seleccionadas')
    await app.getByRole('button', { name: 'Nombre' }).tap()
    await expect(app.getByRole('button', { name: 'Nombre (ascendente)' })).toExist()
    await app.getByRole('button', { name: 'Siguiente' }).tap()
    await app.clock.settle()
    await expect(app.getByRole('checkbox', { name: 'Seleccionar Person 0026' })).toExist()
    await expect(app.getByTestId('data-grid-page')).toHaveText('Página 2')
    await app.getByRole('textbox', { name: 'Buscar personas' }).fill('Person 0001')
    await expect(app.getByRole('checkbox', { name: 'Seleccionar Person 0001' })).toExist()
    await expect(app.getByTestId('data-grid-page')).toHaveText('Página 1')
    await app.getByRole('button', { name: 'Ordenar por nombre descendente' }).tap()
    await expect(app.getByRole('button', { name: 'Nombre (descendente)' })).toExist()
    await app.getByRole('textbox', { name: 'Buscar personas' }).fill('No match')
    const clear = app.getByRole('button', { name: 'Limpiar filtros' })
    await waitForGridElement(app, clear)
    await clear.tap()
    await expect(app.getByRole('checkbox', { name: 'Seleccionar Person 0040' })).toExist()
  }, { targets })
  test('known totals allow direct, first, and last page navigation', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Paginate rows' }).tap()
    const jump = app.getByRole('textbox', { name: 'Jump to page' })
    await jump.fill('49')
    await expect(app.getByTestId('data-grid-page-range')).toHaveText('Enter a page from 1 to 48.')
    await jump.fill('13')
    await app.getByRole('button', { name: 'Go to page' }).tap()
    await expect(app.getByTestId('data-grid-page')).toHaveText('Page 13')
    await app.getByRole('button', { name: 'Last page' }).tap()
    await expect(app.getByTestId('data-grid-page')).toHaveText('Page 48')
    await app.getByRole('button', { name: 'First page' }).tap()
    await expect(app.getByTestId('data-grid-page')).toHaveText('Page 1')
  }, { targets })
  test('changing pages resets the body to the first row', async () => {
    const app = await open('/data-grid')
    await app.getByRole('button', { name: 'Paginate rows' }).tap()
    await app.getByRole('button', { name: 'Jump to last row on page' }).tap()
    if (stage) await app.clock.advance(300)
    await expect(app.getByRole('checkbox', { name: 'Select Person 0025' })).toExist()
    const first = app.getByTestId('grid-page-first-visible')
    expect(Number((await first.text()).split(': ').at(-1)) > 1).toBe(true)
    await app.getByRole('button', { name: 'Next page' }).tap()
    if (stage) await app.clock.advance(300)
    await expect(app.getByRole('checkbox', { name: 'Select Person 0026' })).toExist()
    await expect(first).toHaveText('First visible row on page: 1')
  }, { targets })
  test('wide grids mount offscreen body cells on demand and retain the pinned column', async () => {
    const app = await open('/data-grid-wide')
    if (stage) await app.clock.advance(100)
    const pinned = app.getByRole('gridcell', { name: 'Person 0001' })
    const distant = app.getByRole('gridcell', { name: '1 / metric 100' })
    await expect(pinned).toExist()
    await expect(distant).toHaveCount(0)
    await app.getByRole('button', { name: 'Jump to Metric 100' }).tap()
    await app.clock.advance(300)
    await expect(distant).toExist()
    await expect(app.getByRole('button', { name: 'Metric 99' })).toExist()
    await app.getByRole('button', { name: 'Flag 1 / metric 99' }).tap()
    await expect(app.getByRole('button', { name: 'Unflag 1 / metric 99' })).toExist()
    await expect(pinned).toExist()
    await expect(app.getByRole('gridcell', { name: '1 / metric 1' })).toHaveCount(0)
  }, { targets })
}
