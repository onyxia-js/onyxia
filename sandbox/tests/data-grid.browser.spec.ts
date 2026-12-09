import { expect, test } from '@playwright/test'

test('F2 enters a cell control and Escape resumes grid navigation', async ({
  page,
}) => {
  await page.goto('/data-grid-edit')
  const grid = page.getByRole('grid', { name: 'Editable people' })
  const firstCell = grid.getByRole('gridcell', { name: 'Edit Person 0001' })
  const secondCell = grid.getByRole('gridcell', { name: 'Edit Person 0002' })
  const edit = grid.getByRole('button', { name: 'Edit Person 0001' })

  await grid.press('Enter')
  await expect(firstCell).toBeFocused()
  await page.keyboard.press('F2')
  await expect(edit).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(edit).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(firstCell).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(secondCell).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(firstCell).toBeFocused()
  await page.keyboard.press('F2')
  await page.keyboard.press('Enter')

  const draft = grid.getByRole('textbox', { name: 'Draft name' })
  await expect(draft).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(draft).toBeFocused()

  await draft.evaluate((input) => {
    input.addEventListener('keydown', (event) => {
      if ('key' in event && event.key === 'Escape') event.preventDefault()
    }, { once: true })
  })

  await page.keyboard.press('Escape')
  await expect(draft).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(firstCell).toBeFocused()
  await expect(draft).toHaveCount(0)
})

test('the opt-in slash shortcut focuses search from the grid and leaves nested inputs alone', async ({ page }) => {
  await page.goto('/data-grid?search-shortcut')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  await expect(grid).toHaveAttribute('aria-keyshortcuts', /(?:^| )\/(?: |$)/)
  await grid.press('/')
  await expect(search).toBeFocused()
  await expect(search).toHaveValue('')

  await grid.focus()
  await grid.dispatchEvent('keydown', { key: '/', isComposing: true })
  await expect(grid).toBeFocused()
  await grid.dispatchEvent('keydown', { key: '/', shiftKey: true })
  await expect(search).toBeFocused()

  const first = grid.getByRole('gridcell', { name: 'Person 0001', exact: true })
  await first.press('/')
  await expect(search).toBeFocused()
  const filter = grid.getByRole('textbox', { name: 'Minimum points', exact: true })
  await filter.press('/')
  await expect(filter).toBeFocused()

  await page.goto('/data-grid')
  await grid.press('/')
  await expect(grid).toBeFocused()
})

test('Escape returns from shortcut search to the origin or the grid entry without clearing search', async ({ page }) => {
  await page.goto('/data-grid?search-shortcut')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const first = grid.getByRole('gridcell', { name: 'Person 0001', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })

  await first.press('/')
  await search.fill('Person 0001')
  await search.press('Escape')
  await expect(first).toBeFocused()
  await expect(search).toHaveValue('Person 0001')

  await first.press('/')
  await search.fill('Person 1200')
  await expect(first).toHaveCount(0)
  await search.press('Escape')
  await expect(grid).toBeFocused()
  await expect(search).toHaveValue('Person 1200')

  await search.focus()
  await search.press('Escape')
  await expect(search).toBeFocused()
})

test('the search shortcut can focus an app-owned search input', async ({ page }) => {
  await page.goto('/data-grid?custom-search-shortcut')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Find people', exact: true })
  await grid.press('/')
  await expect(search).toBeFocused()
  await expect(search).toHaveValue('')
  await search.press('Escape')
  await expect(grid).toBeFocused()
})

test('an app-owned search uses the grid draft and Clear filters action', async ({ page }) => {
  await page.clock.install()
  await page.goto('/data-grid?custom-search-shortcut')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Find people', exact: true })
  const clear = page.getByRole('button', { name: 'Clear filters', exact: true })
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000)

  await search.fill('Person 1200')
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
  await clear.press('Enter')
  await page.clock.runFor(250)
  await expect(search).toHaveValue('')
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')

  await search.fill('Person 1200')
  await search.press('Enter')
  await expect(grid).toHaveAttribute('aria-rowcount', '2')
})

test('the grid uses the app heading and instructions', async ({ page }) => {
  await page.goto('/data-grid-locale')
  const grid = page.getByRole('table', { name: 'Personas', exact: true })
  await expect(grid).toHaveAttribute('id', 'people-grid')
  await expect(grid).toHaveAccessibleDescription('Use los filtros para buscar personas por nombre.')
  await page.getByRole('heading', { name: 'Personas', exact: true }).evaluate((heading) => {
    heading.setAttribute('aria-label', 'Directorio de personal')
  })
  await expect(page.getByRole('table', { name: 'Directorio de personal', exact: true })).toHaveCount(1)
})

test('app-owned search, sort, and pagination controls share the default grid model', async ({ page }) => {
  await page.goto('/data-grid-locale')
  const table = page.getByRole('table', { name: 'Personas', exact: true })
  await expect(page.getByRole('button', { name: 'Anterior', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Siguiente', exact: true })).toBeDisabled()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Página 2')
  await page.getByRole('textbox', { name: 'Buscar personas', exact: true }).fill('Person 000')
  await expect(page.getByTestId('data-grid-page')).toHaveText('Página 1')
  await expect(table.getByRole('cell', { name: 'Person 0001', exact: true })).toHaveCount(1)
  await page.getByRole('button', { name: 'Ordenar por nombre descendente', exact: true }).click()
  await expect(table.getByRole('columnheader', { name: 'Nombre (descendente)' })).toHaveAttribute('aria-sort', 'descending')
})

test('an app-owned clear action works in both the toolbar and the empty state', async ({ page }) => {
  await page.goto('/data-grid-locale')
  const search = page.getByRole('textbox', { name: 'Buscar personas', exact: true })
  const clear = page.getByRole('button', { name: 'Limpiar filtros', exact: true })
  const table = page.getByRole('table', { name: 'Personas', exact: true })
  await search.fill('Person 0001')
  await expect(table.getByRole('cell', { name: 'Person 0001', exact: true })).toHaveCount(1)
  await clear.click()
  await expect(search).toHaveValue('')
  await expect(search).toBeFocused()

  await search.fill('No match')
  await expect(table.getByText('No hay coincidencias')).toHaveCount(1)
  await expect(clear).toHaveCount(1)
  await clear.click()
  await expect(search).toHaveValue('')
  await expect(search).toBeFocused()
  await expect(table.getByRole('cell', { name: 'Person 0001', exact: true })).toHaveCount(1)
})

test('clearing only search discards a draft and preserves applied column filters', async ({ page }) => {
  await page.clock.install()
  await page.goto('/data-grid?saved-query&debounced-search')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  const clearSearch = page.getByRole('button', { name: 'Clear search', exact: true })
  const pageNumber = page.getByTestId('data-grid-page')
  await page.getByRole('button', { name: 'Paginate rows', exact: true }).click()
  await grid.getByRole('button', { name: 'Filter team', exact: true }).click()
  await grid.getByRole('checkbox', { name: 'Design (400)', exact: true }).check()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(pageNumber).toHaveText('Page 2')
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000)

  await search.fill('Person 1200')
  await clearSearch.press('Enter')
  await expect(search).toBeFocused()
  await page.clock.runFor(250)
  await expect(search).toHaveValue('')
  await expect(pageNumber).toHaveText('Page 2')
  await expect(grid).toHaveAttribute('aria-rowcount', '401')

  await search.fill('Person 000')
  await search.press('Enter')
  await expect(pageNumber).toHaveText('Page 1')
  await expect(grid).toHaveAttribute('aria-rowcount', '4')
  await clearSearch.press('Enter')
  await expect(search).toHaveValue('')
  await expect(grid).toHaveAttribute('aria-rowcount', '401')
  await expect(grid.getByRole('checkbox', { name: 'Design (400)', exact: true })).toBeChecked()
})

test('remote search delays typing, flushes on Enter, and cancels a cleared draft', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/data-grid-people' && request.method() === 'GET') {
      requests.push(url.searchParams.get('query') ?? '')
    }
  })
  await page.clock.install()
  await page.goto('/data-grid-remote')
  const grid = page.getByRole('table', { name: 'Remote people', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0010', exact: true })).toBeEnabled()
  requests.length = 0
  const selectMatching = page.getByRole('button', { name: 'Select all matching people', exact: true })
  const copyLink = page.getByRole('button', { name: 'Copy query link', exact: true })

  await expect(selectMatching).toBeEnabled()
  await search.fill('Person 000')
  await search.fill('Person 0001')
  await expect(search).toHaveValue('Person 0001')
  await expect(selectMatching).toBeDisabled()
  await expect(copyLink).toBeDisabled()
  await page.clock.runFor(300)
  await expect(grid).toHaveAttribute('aria-rowcount', '2')
  expect(requests).toEqual(['Person 0001'])
  await expect(selectMatching).toBeEnabled()
  await expect(copyLink).toBeEnabled()
  await selectMatching.click()
  const saveMatching = page.getByRole('button', { name: 'Save matching people as CSV', exact: true })
  await expect(saveMatching).toBeEnabled()

  await search.fill('Person 1200')
  await expect(saveMatching).toBeDisabled()
  await expect(search).toHaveValue('Person 1200')
  await search.press('Enter')
  await expect(grid.getByRole('checkbox', { name: 'Select Person 1200', exact: true })).toBeEnabled()
  expect(requests).toEqual(['Person 0001', 'Person 1200'])

  await search.fill('Person 0400')
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await page.clock.runFor(300)
  await expect(search).toHaveValue('')
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
  await expect(selectMatching).toBeEnabled()
  expect(requests).toEqual(['Person 0001', 'Person 1200', ''])
})

test('a replacement query retains rows while loading and ignores a late response', async ({ page }) => {
  const hold = Promise.withResolvers<void>()
  const started = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()
  await page.route('**/data-grid-people?**', async (route) => {
    if (new URL(route.request().url()).searchParams.get('query') !== 'Person 0002') {
      await route.continue()
      return
    }

    started.resolve()
    await hold.promise
    try {
      const response = await route.fetch()
      await route.fulfill({ response })
    } catch {
      // The browser may already have discarded the aborted request.
    } finally {
      released.resolve()
    }
  })

  await page.goto('/data-grid-remote')
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  const first = page.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  const newest = page.getByRole('checkbox', { name: 'Select Person 1200', exact: true })
  await expect(first).toBeEnabled()
  await search.fill('Person 0002')
  await search.press('Enter')
  try {
    await started.promise
    await expect(first).toBeVisible()
    await expect(page.getByRole('button', { name: 'Select all matching people' })).toBeDisabled()
    await search.fill('Person 1200')
    await search.press('Enter')
    await expect(newest).toBeEnabled()
  } finally {
    hold.resolve()
  }
  await released.promise
  await expect(newest).toBeEnabled()
  await expect(page.getByRole('checkbox', { name: 'Select Person 0002', exact: true })).toHaveCount(0)
})

test('a remote grid waits for permission and can pause an in-flight request', async ({ page }) => {
  let requests = 0
  const firstStarted = Promise.withResolvers<void>()
  const releaseFirst = Promise.withResolvers<void>()
  await page.route('**/data-grid-people?**', async (route) => {
    requests += 1
    if (requests === 1) {
      firstStarted.resolve()
      await releaseFirst.promise
      await route.abort().catch(() => {})
    } else {
      await route.continue()
    }
  })

  await page.goto('/data-grid-remote?wait-for-load')
  const grid = page.getByRole('table', { name: 'Remote people' })
  const paused = page.getByText('People loading is paused')
  const enable = page.getByRole('button', { name: 'Enable people loading' })
  const pause = page.getByRole('button', { name: 'Pause people loading' })
  const firstPerson = grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  await expect(paused).toBeVisible()
  await expect(grid).toHaveAttribute('aria-busy', 'false')
  await expect(page.getByRole('button', { name: 'Next page', exact: true })).toBeDisabled()
  expect(requests).toBe(0)

  await enable.click()
  try {
    await firstStarted.promise
    await expect(grid).toHaveAttribute('aria-busy', 'true')
    await pause.click()
    await expect(paused).toBeVisible()
    await expect(grid).toHaveAttribute('aria-busy', 'false')
  } finally {
    releaseFirst.resolve()
  }

  await enable.click()
  await expect(firstPerson).toBeEnabled()
  expect(requests).toBe(2)
  await pause.click()
  await expect(firstPerson).toBeVisible()
  await expect(firstPerson).toBeDisabled()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('switching datasets discards retained rows through loading and failure', async ({ page }) => {
  const started = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  let attempts = 0
  await page.route('**/data-grid-people?**', async (route) => {
    const query = new URL(route.request().url()).searchParams.get('query')
    if (query === 'Person 1200' && ++attempts === 1) {
      started.resolve()
      await release.promise
      await route.fulfill({ status: 503 })
    } else {
      await route.continue()
    }
  })

  await page.goto('/data-grid-remote?switch-dataset')
  const first = page.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  await expect(first).toBeEnabled()
  await page.getByRole('button', { name: 'Switch people dataset' }).click()
  try {
    await started.promise
    await expect(first).toHaveCount(0)
  } finally {
    release.resolve()
  }

  await expect(page.getByRole('alert')).toHaveText('Could not load people')
  await expect(first).toHaveCount(0)
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Select Person 1200', exact: true })).toBeEnabled()
})

test('a failed remote query retains rows and retries the current query', async ({ page }) => {
  const attempts: string[] = []
  await page.route('**/data-grid-people?**', async (route) => {
    const query = new URL(route.request().url()).searchParams.get('query')
    if (query) attempts.push(query)
    if (query && attempts.length === 1) {
      await route.fulfill({ status: 503 })
    } else {
      await route.continue()
    }
  })

  await page.goto('/data-grid-remote')
  const first = page.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  await expect(first).toBeEnabled()
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  await search.fill('Person 1200')
  await search.press('Enter')
  await expect(page.getByRole('alert')).toHaveText('Could not load people')
  await expect(first).toBeVisible()
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Select Person 1200', exact: true })).toBeEnabled()
  expect(attempts).toEqual(['Person 1200', 'Person 1200'])
})

test('a copied remote grid link restores the query before fetching its first results', async ({ page }) => {
  let copied = ''
  await page.exposeFunction('recordRemoteGridLink', (value: string) => { copied = value })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: Reflect.get(window, 'recordRemoteGridLink') },
    })
  })
  await page.goto('/data-grid-remote')
  const grid = page.getByRole('table', { name: 'Remote people' })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeEnabled()
  await search.fill('Person 00')
  await expect(grid).toHaveAttribute('aria-rowcount', '100')
  await grid.getByRole('button', { name: 'Filter team', exact: true }).click()
  await grid.getByRole('checkbox', { name: 'Design (33)', exact: true }).check()
  await grid.getByRole('button', { name: 'Name', exact: true }).click()
  await grid.getByRole('button', { name: 'Name (ascending)', exact: true }).click()
  const next = page.getByRole('button', { name: 'Next page', exact: true })
  await next.click()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 2')
  await page.getByRole('button', { name: 'Copy query link', exact: true }).click()
  await expect(page.getByText('Copied query link', { exact: true })).toBeVisible()
  const firstRequest = page.waitForRequest((request) => new URL(request.url()).pathname === '/data-grid-people')
  await page.goto(copied)

  const params = new URL((await firstRequest).url()).searchParams
  expect(params.get('query')).toBe('Person 00')
  expect(params.getAll('team')).toEqual(['Design'])
  expect(params.get('sort')).toBe('desc')
  expect(params.get('page')).toBe('1')
  await expect(search).toHaveValue('Person 00')
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0067', exact: true })).toBeEnabled()

  await page.goto('/data-grid-remote?view=%7Bbroken')
  await expect(page.getByText('Could not open shared query', { exact: true })).toBeVisible()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeEnabled()
})

test('a shared query with an unsupported page size keeps its filter on page one', async ({ page }) => {
  const params = new URLSearchParams({
    view: JSON.stringify({
      version: 1,
      query: {
        sorting: [],
        columnFilters: [],
        globalFilter: 'Person 1200',
        pagination: { pageIndex: 4, pageSize: 100 },
      },
    }),
  })
  const firstRequest = page.waitForRequest((request) => new URL(request.url()).pathname === '/data-grid-people')
  await page.goto(`/data-grid-remote?${params}`)

  const request = new URL((await firstRequest).url()).searchParams
  expect(request.get('size')).toBe('10')
  expect(request.get('page')).toBe('0')
  expect(request.get('query')).toBe('Person 1200')
  await expect(page.getByRole('checkbox', { name: 'Select Person 1200', exact: true })).toBeEnabled()
  await expect(page.getByText('Could not open shared query', { exact: true })).toHaveCount(0)
})

test('an out-of-date shared page recovers using the latest server total', async ({ page }) => {
  const requests: { pageIndex: string | null; query: string | null }[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.pathname === '/data-grid-people') {
      requests.push({ pageIndex: url.searchParams.get('page'), query: url.searchParams.get('query') })
    }
  })
  const shared = (query: string) => new URLSearchParams({
    view: JSON.stringify({
      version: 1,
      query: {
        globalFilter: query,
        sorting: [],
        columnFilters: [],
        pagination: { pageIndex: 4200, pageSize: 10 },
      },
    }),
  })

  await page.goto(`/data-grid-remote?${shared('Person 000')}`)
  const grid = page.getByRole('table', { name: 'Remote people' })
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeEnabled()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 1')
  expect(requests).toEqual([
    { pageIndex: '4200', query: 'Person 000' },
    { pageIndex: '0', query: 'Person 000' },
  ])

  requests.length = 0
  await page.goto(`/data-grid-remote?${shared('Person 00')}`)
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0091', exact: true })).toBeEnabled()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 10')
  expect(requests).toEqual([
    { pageIndex: '4200', query: 'Person 00' },
    { pageIndex: '9', query: 'Person 00' },
  ])

  requests.length = 0
  await page.goto(`/data-grid-remote?${shared('No such person')}`)
  await expect(grid.getByText('No matching rows', { exact: true })).toBeVisible()
  expect(requests).toEqual([
    { pageIndex: '4200', query: 'No such person' },
    { pageIndex: '0', query: 'No such person' },
  ])
})

test('opening a copied cursor query starts at the first batch without a session token', async ({ page }) => {
  let copied = ''
  await page.exposeFunction('recordCursorGridLink', (value: string) => { copied = value })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: Reflect.get(window, 'recordCursorGridLink') },
    })
  })
  await page.goto('/data-grid-remote')
  await page.getByRole('button', { name: 'Use cursor pagination' }).click()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 2')
  await page.getByRole('button', { name: 'Copy query link', exact: true }).click()
  await expect(page.getByText('Copied query link', { exact: true })).toBeVisible()

  const firstRequest = page.waitForRequest((request) => new URL(request.url()).pathname === '/data-grid-people')
  await page.goto(copied)
  const params = new URL((await firstRequest).url()).searchParams
  expect(params.get('mode')).toBe('cursor')
  expect(params.has('after')).toBe(false)
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 1')
  await expect(page.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeEnabled()
})

test('server cursor pages use continuation tokens and preserve selection', async ({
  page,
}) => {
  await page.goto('/data-grid-remote')
  const first = page.getByRole('checkbox', { name: 'Select Person 0001' })
  const next = page.getByRole('button', { name: 'Next page' })
  const previous = page.getByRole('button', { name: 'Previous page' })
  const clearUnloaded = page.getByRole('button', { name: 'Clear unloaded selection', exact: true })
  const pageStatus = page.getByTestId('data-grid-page')
  const table = page.getByRole('table', { name: 'Remote people' })

  await expect(first).toBeEnabled()
  await expect(table).toHaveAttribute('aria-rowcount', '1201')
  const initialRequest = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/data-grid-people' && url.searchParams.get('mode') === 'cursor'
  })
  await page.getByRole('button', { name: 'Use cursor pagination' }).click()
  const firstResponse = await (await initialRequest).json()

  expect(firstResponse.rowCount).toBeUndefined()
  await expect(table).toHaveAttribute('aria-rowcount', '-1')
  expect(firstResponse.nextCursor).toBe('10')
  await first.check()
  await expect(previous).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Last page' })).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Jump to page' })).toHaveCount(0)

  async function followCursor(button: typeof next, after: string, number: number, firstName: string) {
    const continuation = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return url.pathname === '/data-grid-people' && url.searchParams.has('after')
    })

    await button.click()
    const url = new URL((await continuation).url())
    expect(url.searchParams.get('after')).toBe(after)
    expect(url.searchParams.has('page')).toBe(false)
    await expect(pageStatus).toHaveText(`Page ${number}`)
    await expect(page.getByRole('checkbox', { name: `Select ${firstName}` })).toBeEnabled()
    await expect(page.getByTestId('data-grid-selection-count')).toHaveText('1 selected')
  }

  await followCursor(next, '10', 2, 'Person 0011')
  await expect(clearUnloaded).toBeEnabled()
  await followCursor(next, '20', 3, 'Person 0021')
  await followCursor(previous, '10', 2, 'Person 0011')
  await previous.click()
  await expect(pageStatus).toHaveText('Page 1')
  await expect(first).toBeChecked()
  await expect(clearUnloaded).toHaveCount(0)
  await followCursor(next, '10', 2, 'Person 0011')

  await page.getByRole('textbox', { name: 'Search rows' }).fill('Person 000')
  await expect(pageStatus).toHaveText('Page 1')
  await expect(first).toBeChecked()
  await expect(next).toBeDisabled()
  await expect(previous).toBeDisabled()
  await expect(page.getByRole('checkbox', { name: 'Select Person 0011' })).toHaveCount(0)

  const second = page.getByRole('checkbox', { name: 'Select Person 0002', exact: true })
  await second.check()
  await page.getByRole('textbox', { name: 'Search rows' }).fill('Person 0002')
  await expect(first).toHaveCount(0)
  await clearUnloaded.click()
  await expect(second).toBeChecked()
  await expect(page.getByTestId('data-grid-selection-count')).toHaveText('1 selected')
  await expect(clearUnloaded).toHaveCount(0)
})

test('cursor row indices follow the returned offsets after a short page', async ({ page }) => {
  let releaseNext = () => {}
  const holdNext = new Promise<void>((resolve) => { releaseNext = resolve })
  await page.route('**/data-grid-people?*', async (route) => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('mode') !== 'cursor' || params.has('after')) {
      if (params.get('after') === '3') await holdNext
      await route.continue()
      return
    }

    const response = await route.fetch()
    const payload = await response.json()
    await route.fulfill({
      response,
      json: { ...payload, rows: payload.rows.slice(0, 3), nextCursor: '3' },
    })
  })

  await page.goto('/data-grid-remote')
  const table = page.getByRole('table', { name: 'Remote people' })
  const next = page.getByRole('button', { name: 'Next page', exact: true })
  await page.getByRole('button', { name: 'Use cursor pagination', exact: true }).click()
  await expect(table).toHaveAttribute('aria-rowcount', '-1')
  const continuation = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/data-grid-people' && url.searchParams.get('after') === '3'
  })
  try {
    await next.click()
    await expect(table).toHaveAttribute('aria-busy', 'true')
    const first = table.getByRole('row').filter({
      has: page.getByRole('checkbox', { name: 'Select Person 0001', exact: true }),
    })
    await expect(first).toHaveAttribute('aria-rowindex', '2')
  } finally {
    releaseNext()
  }
  await continuation
  const fourth = table.getByRole('row').filter({
    has: page.getByRole('checkbox', { name: 'Select Person 0004', exact: true }),
  })
  await expect(fourth).toHaveAttribute('aria-rowindex', '5')
})

test('server row metadata cannot overflow accessible row numbers', async ({ page }) => {
  await page.route('**/data-grid-people?*', async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      json: {
        ...await response.json(),
        rowCount: Number.MAX_SAFE_INTEGER,
        rowIndexOffset: Number.MAX_SAFE_INTEGER,
      },
    })
  })
  await page.goto('/data-grid-remote')
  const table = page.getByRole('table', { name: 'Remote people' })
  const first = table.getByRole('row').filter({
    has: page.getByRole('checkbox', { name: 'Select Person 0001', exact: true }),
  })
  const second = table.getByRole('row').filter({
    has: page.getByRole('checkbox', { name: 'Select Person 0002', exact: true }),
  })
  await expect(first).toHaveAttribute('aria-rowindex', '2')
  await expect(second).toHaveAttribute('aria-rowindex', '3')
  await expect(table).toHaveAttribute('aria-rowcount', '-1')
})

test('manual row moves request a new order and pause while sorted', async ({
  page,
}) => {
  await page.goto('/data-grid-edit')
  const grid = page.getByRole('grid', { name: 'Editable people' })
  const first = grid.getByRole('row').filter({
    has: page.getByRole('button', { name: 'Edit Person 0001' }),
  })
  const later = grid.getByRole('button', { name: 'Move Person 0001 later' })
  const earlier = grid.getByRole('button', { name: 'Move Person 0001 earlier' })

  await expect(first).toHaveAttribute('aria-rowindex', '2')
  await expect(earlier).toBeDisabled()
  await later.press('Enter')
  await expect(first).toHaveAttribute('aria-rowindex', '3')
  await expect(later).toBeFocused()
  await earlier.press('Enter')
  await expect(first).toHaveAttribute('aria-rowindex', '2')
  await expect(later).toBeFocused()
  await grid.getByRole('button', { name: 'Name', exact: true }).click()
  await expect(earlier).toBeDisabled()
  await expect(later).toBeDisabled()
})

for (const direction of ['ltr', 'rtl']) {
  test(`keyboard navigation reaches selection and actions on virtual ${direction} rows`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 540, height: 900 })
    await page.goto('/data-grid')
    if (direction === 'rtl') {
      await page.getByRole('button', { name: 'Right-to-left layout' }).click()
    }
    const grid = page.getByRole('grid', { name: 'People', exact: true })
    const select = grid.getByRole('gridcell', { name: 'Select Person 0001' })
    const name = grid.getByRole('gridcell', { name: 'Person 0001', exact: true })
    const pin = grid.getByRole('button', { name: 'Pin Person 0001 to top' })
    const actions = grid.getByRole('gridcell').filter({
      has: page.getByRole('button', { name: 'Pin Person 0001 to top' }),
    })

    await grid.press('Enter')
    await expect(select).toBeFocused()
    await page.keyboard.press('Space')
    await expect(grid.getByRole('checkbox', { name: 'Select Person 0001' })).toBeChecked()
    await page.keyboard.press(direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
    await expect(name).toBeFocused()
    await page.keyboard.press('End')
    await expect(actions).toBeFocused()
    await expect(actions).toBeInViewport()
    await page.keyboard.press('F2')
    await expect(pin).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(actions).toBeFocused()
    await page.keyboard.press('Home')
    await expect(select).toBeFocused()
    await expect(select).toBeInViewport()
    await page.keyboard.press('Control+End')
    await expect(grid.getByRole('gridcell').filter({
      has: page.getByRole('button', { name: 'Pin Person 1200 to top' }),
    })).toBeFocused()
  })
}

test('pinned rows retain selection when moving between edges and back to the body', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const top = grid.locator('[data-grid-pinned-rows="top"]')
  const bottom = grid.locator('[data-grid-pinned-rows="bottom"]')
  const checkbox = grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  await checkbox.check()
  await grid.getByRole('button', { name: 'Pin Person 0001 to top', exact: true }).click()
  await expect(top.getByRole('checkbox', { name: 'Select Person 0001' })).toBeChecked()
  await top.getByRole('button', { name: 'Pin Person 0001 to bottom' }).click()
  await expect(bottom.getByRole('checkbox', { name: 'Select Person 0001' })).toBeChecked()
  await bottom.getByRole('button', { name: 'Unpin Person 0001' }).click()
  await expect(bottom).toHaveCount(0)
  await expect(checkbox).toBeChecked()
})

test('saved pins return to both edges after reload and filtering', async ({ page }) => {
  await page.goto('/data-grid?save-pins')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const top = grid.locator('[data-grid-pinned-rows="top"]')
  const bottom = grid.locator('[data-grid-pinned-rows="bottom"]')

  await grid.getByRole('button', { name: 'Pin Person 0001 to top', exact: true }).click()
  await grid.getByRole('button', { name: 'Pin Person 0002 to bottom', exact: true }).click()
  await page.getByRole('button', { name: 'Save row pins', exact: true }).click()
  await expect(page.getByText('Saved row pins', { exact: true })).toBeVisible()

  await page.reload()
  await page.getByRole('textbox', { name: 'Search rows', exact: true }).fill('Person 0003')
  await expect(grid.getByRole('gridcell', { name: 'Person 0003', exact: true })).toBeVisible()
  await expect(grid.getByRole('gridcell', { name: 'Person 0001', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Restore row pins', exact: true }).click()
  await expect(page.getByText('Restored row pins', { exact: true })).toBeVisible()
  await expect(top.getByRole('gridcell', { name: 'Person 0001', exact: true })).toBeVisible()
  await expect(bottom.getByRole('gridcell', { name: 'Person 0002', exact: true })).toBeVisible()
})

test('keyboard pinning restores focus to the relocated actions cell', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const top = grid.locator('[data-grid-pinned-rows="top"]')
  const bottom = grid.locator('[data-grid-pinned-rows="bottom"]')
  const pinTop = grid.getByRole('button', { name: 'Pin Person 0001 to top', exact: true })
  const pinBottom = top.getByRole('button', { name: 'Pin Person 0001 to bottom', exact: true })

  await pinTop.press('Enter')
  await expect(top.getByRole('gridcell').filter({
    has: page.getByRole('button', { name: 'Pin Person 0001 to bottom', exact: true }),
  })).toBeFocused()
  await pinBottom.press('Enter')
  await expect(bottom.getByRole('gridcell').filter({
    has: page.getByRole('button', { name: 'Unpin Person 0001', exact: true }),
  })).toBeFocused()
  await bottom.getByRole('button', { name: 'Unpin Person 0001', exact: true }).press('Enter')
  await expect(bottom).toHaveCount(0)
  await expect(grid.getByRole('gridcell').filter({ has: page.getByRole('button', { name: 'Pin Person 0001 to top', exact: true }) })).toBeFocused()
})

test('spanning and pinned headers use the same column indices as body cells', async ({
  page,
}) => {
  await page.goto('/data-grid?accessible')
  // Check the name separately so layout queries do not repeatedly resolve it in Firefox.
  const grid = page.locator('#people-grid')
  const group = grid.getByRole('columnheader', { name: 'Identity', exact: true })
  const headerRows = grid.locator('[data-grid-header] [role="row"]')

  async function headerIndices(index: number) {
    return headerRows.nth(index).locator('[role="columnheader"]').evaluateAll((headers) =>
      headers.map((header) => header.getAttribute('aria-colindex')),
    )
  }

  await expect(grid).toHaveAccessibleName('People')
  await expect(grid).toHaveAccessibleDescription('Press Enter to enter the grid, then use arrow keys to move between cells.')
  await page.getByRole('button', { name: 'Group column headers' }).click()
  await expect(group).toHaveAttribute('aria-colindex', '2')
  await expect(group).toHaveAttribute('aria-colspan', '2')
  await expect.poll(() => headerIndices(0)).toEqual(['1', '2', '4', '5'])
  await expect.poll(() => headerIndices(1)).toEqual(['1', '2', '3', '4', '5'])

  await page.getByRole('button', { name: 'Column settings' }).click()
  await page.getByRole('button', { name: 'Pin name left' }).click()
  await expect(group).toHaveCount(2)
  await expect(group.nth(0)).toHaveAttribute('aria-colindex', '2')
  await expect(group.nth(1)).toHaveAttribute('aria-colindex', '3')
  await expect(group.nth(0)).toHaveAttribute('aria-colspan', '1')
  await expect(group.nth(1)).toHaveAttribute('aria-colspan', '1')

  await page.getByRole('button', { name: 'Hide team' }).click()
  await expect(group).toHaveCount(1)
  await expect(grid).toHaveAttribute('aria-colcount', '4')
  await expect.poll(() => headerIndices(0)).toEqual(['1', '2', '3', '4'])
  const name = grid.getByRole('gridcell', { name: 'Person 0001', exact: true })
  await expect(name).toHaveAttribute('aria-colindex', '2')
})

test('a pinned split sort group exposes aria-sort on one header segment', async ({ page }) => {
  await page.goto('/data-grid?sortable-group')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const group = grid.locator('[role="columnheader"][data-grid-column="identity"]')
  await page.getByRole('button', { name: 'Group column headers', exact: true }).click()
  await group.getByRole('button', { name: 'Identity', exact: true }).click()
  await expect(group).toHaveAttribute('aria-sort', 'ascending')

  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  await page.getByRole('button', { name: 'Pin name left', exact: true }).click()
  await expect(group).toHaveCount(2)
  await expect(group.first()).toHaveAttribute('aria-sort', 'ascending')
  await expect(group.last()).not.toHaveAttribute('aria-sort', /./)

  await group.last().getByRole('button', { name: 'Identity (ascending)', exact: true }).click()
  await expect(group.first()).toHaveAttribute('aria-sort', 'descending')
  await expect(group.last()).not.toHaveAttribute('aria-sort', /./)

  await page.getByRole('button', { name: 'Right-to-left layout', exact: true }).click()
  await expect(group.first()).toHaveAttribute('aria-sort', 'descending')
  await expect(group.last()).not.toHaveAttribute('aria-sort', /./)
  await page.getByRole('button', { name: 'Pin name right', exact: true }).click()
  await expect(group).toHaveCount(1)
  await expect(group).toHaveAttribute('aria-sort', 'descending')
})

test('the sort panel offers one control for a group split by pinning', async ({ page }) => {
  await page.goto('/data-grid?sortable-group')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const group = grid.locator('[role="columnheader"][data-grid-column="identity"]')
  await page.getByRole('button', { name: 'Group column headers', exact: true }).click()
  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  await page.getByRole('button', { name: 'Pin name left', exact: true }).click()
  await expect(group).toHaveCount(2)

  const trigger = page.getByRole('button', { name: 'Sort columns', exact: true })
  await trigger.click()
  const panel = page.getByRole('group', { name: 'Sort columns', exact: true })
  const descending = panel.getByRole('button', { name: 'Sort Identity descending', exact: true })
  await expect(descending).toHaveCount(1)
  await descending.press('Enter')
  await expect(group.first()).toHaveAttribute('aria-sort', 'descending')

  const remove = panel.getByRole('button', { name: 'Remove Identity sort', exact: true })
  await remove.press('Enter')
  await expect(group.first()).not.toHaveAttribute('aria-sort', /./)
  await expect(remove).toBeDisabled()
  await expect(remove).toBeFocused()
  await remove.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('appends cursor batches and retries without discarding visible rows', async ({
  page,
}) => {
  let failed = false
  const attemptedCursors: string[] = []
  await page.route('**/data-grid-people?*', async (route) => {
    const url = new URL(route.request().url())
    const after = url.searchParams.get('after')
    if (after !== null) attemptedCursors.push(after)
    if (after === '25' && !failed) {
      failed = true
      await route.fulfill({ status: 503, body: 'Unavailable' })
    } else {
      await route.continue()
    }
  })

  await page.goto('/data-grid-infinite')
  const table = page.getByRole('table', { name: 'People batches' })
  const first = table.getByRole('checkbox', { name: 'Select Person 0001' })
  const more = page.getByRole('button', { name: 'Load more rows' })
  await first.check()
  await more.click()
  await expect(page.getByRole('alert')).toHaveText('Could not load more people')
  await expect(first).toBeChecked()
  await expect(more).toBeDisabled()

  const retryResponse = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/data-grid-people' && url.searchParams.get('after') === '25' && response.ok()
  })
  await page.getByRole('button', { name: 'Retry' }).click()
  await retryResponse
  await expect(table).toHaveAttribute('aria-busy', 'false')
  await expect(first).toBeChecked()

  const automatic = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/data-grid-people' && url.searchParams.get('after') === '50' && response.ok()
  })
  await first.evaluate((checkbox) => {
    let scroller = checkbox.parentElement
    while (scroller && scroller.scrollHeight <= scroller.clientHeight) {
      scroller = scroller.parentElement
    }
    if (!scroller) throw new Error('Expected a vertical grid scroller')
    scroller.scrollTop = scroller.scrollHeight
  })
  await automatic
  await expect(table).toHaveAttribute('aria-busy', 'false')
  await expect(page.getByTestId('data-grid-selection-count')).toHaveText('1 selected')
  expect(attemptedCursors).toEqual(['25', '25', '50'])
})

test('facet counts respond to other filters and keep zero-count choices clearable', async ({
  page,
}) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const first = grid.getByRole('checkbox', { name: 'Select Person 0001' })
  await grid.getByRole('button', { name: 'Filter team' }).click()
  await grid.getByText('Engineering (400)', { exact: true }).click()
  await expect(grid.getByRole('checkbox', { name: 'Engineering (400)' })).toBeChecked()
  await grid.getByRole('checkbox', { name: 'Operations (400)' }).check()
  await expect(first).toHaveCount(0)
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0002' })).toBeVisible()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0003' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Search rows' }).fill('Person 0001')
  const engineering = grid.getByRole('checkbox', { name: 'Engineering (0)' })
  const operations = grid.getByRole('checkbox', { name: 'Operations (0)' })
  await expect(engineering).toBeChecked()
  await expect(operations).toBeChecked()
  await expect(grid.getByRole('checkbox', { name: 'Design (1)' })).toBeEnabled()
  await engineering.click()
  await expect(engineering).toHaveCount(0)
  await operations.click()
  await expect(operations).toHaveCount(0)
  await expect(first).toBeVisible()
})

test('Escape closes facet choices and returns focus without clearing selection', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const trigger = grid.getByRole('button', { name: 'Filter team', exact: true })
  const group = grid.getByRole('group', { name: 'Filter team', exact: true })
  const choice = group.getByRole('checkbox', { name: 'Engineering (400)' })
  await trigger.press('Enter')
  await expect(trigger).toHaveAttribute('aria-expanded', 'true')
  expect(await trigger.getAttribute('aria-controls')).toBe(await group.getAttribute('id'))
  await choice.check()
  await choice.press('Escape')

  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAttribute('aria-expanded', 'false')
  await expect(group).toHaveCount(0)
  await trigger.press('Enter')
  await expect(choice).toBeChecked()
  await trigger.press('Escape')
  await expect(group).toHaveCount(0)
})

test('clears active search and column filters from a populated grid', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const first = grid.getByRole('checkbox', { name: 'Select Person 0001' })
  const second = grid.getByRole('checkbox', { name: 'Select Person 0002' })
  const clear = page.getByRole('button', { name: 'Clear filters' })
  const search = page.getByRole('textbox', { name: 'Search rows' })
  await first.check()
  await search.fill('Person 000')
  await grid.getByRole('button', { name: 'Filter team' }).click()
  await grid.getByRole('checkbox', { name: 'Engineering (3)' }).check()
  await expect(first).toHaveCount(0)
  await expect(second).toHaveCount(1)

  await clear.click()
  await expect(search).toHaveValue('')
  await expect(first).toBeChecked()
  await expect(clear).toHaveCount(0)
})

for (const mode of ['range-filter', 'custom-range-filter']) {
  test(`resetting filters or restoring a view discards unapplied column bounds with ${mode}`, async ({ page }) => {
    await page.goto(`/data-grid?${mode}&saved-query`)
    const grid = page.getByRole('grid', { name: 'People', exact: true })
    const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
    const minimum = grid.getByRole('textbox', { name: 'Minimum points', exact: true })
    const maximum = grid.getByRole('textbox', { name: 'Maximum points', exact: true })
    const apply = grid.getByRole('button', { name: 'Apply points filter', exact: true })
    await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeEnabled()
    const clearFilters = page.getByRole('button', { name: 'Clear filters', exact: true })
    const save = page.getByRole('button', { name: 'Save query', exact: true })
    const pageNumber = page.getByTestId('data-grid-page')
    await page.getByRole('button', { name: 'Paginate rows', exact: true }).click()
    await page.getByRole('button', { name: 'Next page', exact: true }).click()
    await expect(pageNumber).toHaveText('Page 2')
    await expect(clearFilters).toHaveCount(0)
    await minimum.fill('20')
    await expect(save).toBeDisabled()
    await clearFilters.click()
    await expect(minimum).toHaveValue('')
    await expect(save).toBeEnabled()
    await expect(pageNumber).toHaveText('Page 2')
    await search.fill('Person 00')
    await minimum.fill('20')
    await expect(apply).toBeEnabled()
    await clearFilters.click()
    await expect(minimum).toHaveValue('')
    await expect(search).toHaveValue('')
    await expect(apply).toBeDisabled()

    await minimum.fill('20')
    await apply.click()
    await save.click()
    await maximum.fill('30')
    await search.fill('Person 00')
    await page.getByRole('button', { name: 'Clear search', exact: true }).click()
    await expect(maximum).toHaveValue('30')
    await page.getByRole('button', { name: 'Restore query', exact: true }).click()
    await expect(minimum).toHaveValue('20')
    await expect(maximum).toHaveValue('')
    await expect(apply).toBeDisabled()
  })
}

test('the default numeric filter applies inclusive and open bounds and rejects a reversed range', async ({ page }) => {
  await page.goto('/data-grid?range-filter&active-filters')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const minimum = grid.getByRole('textbox', { name: 'Minimum points', exact: true })
  const maximum = grid.getByRole('textbox', { name: 'Maximum points', exact: true })
  const apply = grid.getByRole('button', { name: 'Apply points filter', exact: true })
  await expect(apply).toBeDisabled()
  await minimum.fill('20')
  await maximum.fill('22')
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
  await apply.click()
  await expect(grid).toHaveAttribute('aria-rowcount', '4')
  await expect(page.getByRole('button', { name: 'Clear Points filter', exact: true })).toHaveAccessibleDescription('20 to 22')
  await expect(grid.getByRole('gridcell', { name: 'Person 0020', exact: true })).toBeVisible()
  await expect(grid.getByRole('gridcell', { name: 'Person 0022', exact: true })).toBeVisible()

  await minimum.fill('25')
  await expect(minimum).toHaveAttribute('aria-invalid', 'true')
  await expect(minimum).toHaveAccessibleDescription('Enter numbers with the minimum no greater than the maximum.')
  await expect(apply).toBeDisabled()
  await minimum.press('Enter')
  await expect(grid).toHaveAttribute('aria-rowcount', '4')
  await minimum.press('Escape')
  await expect(minimum).toHaveValue('20')
  await expect(maximum).toHaveValue('22')

  await minimum.fill('')
  await minimum.press('Enter')
  await expect(grid).toHaveAttribute('aria-rowcount', '23')
  await expect(maximum).toHaveValue('22')
  await maximum.fill('')
  await apply.click()
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
})

test('a boolean filter keeps No distinct from Any after saving and restoring', async ({ page }) => {
  await page.goto('/data-grid?boolean-filter&active-filters&saved-query')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const filter = grid.getByRole('combobox', { name: 'Filter reviewed', exact: true })
  const clear = page.getByRole('button', { name: 'Clear Reviewed filter', exact: true })
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeEnabled()
  await expect(filter).toHaveValue('')
  await filter.selectOption({ label: 'No' })
  await expect(grid).toHaveAttribute('aria-rowcount', '3')
  await expect(grid.getByRole('gridcell', { name: 'Person 0001', exact: true })).toBeVisible()
  await expect(grid.getByRole('gridcell', { name: 'Person 0002', exact: true })).toHaveCount(0)
  await expect(clear).toHaveAccessibleDescription('No')
  await page.getByRole('button', { name: 'Save query', exact: true }).click()

  await filter.selectOption({ label: 'Yes' })
  await expect(grid.getByRole('gridcell', { name: 'Person 0002', exact: true })).toBeVisible()
  await expect(clear).toHaveAccessibleDescription('Yes')
  await filter.selectOption({ label: 'Any' })
  await expect(grid).toHaveAttribute('aria-rowcount', '5')
  await expect(clear).toHaveCount(0)

  await page.reload()
  await page.getByRole('button', { name: 'Restore query', exact: true }).click()
  await expect(filter).toHaveValue('false')
  await expect(clear).toHaveAccessibleDescription('No')
  await expect(grid).toHaveAttribute('aria-rowcount', '3')
})

test('the date range filter validates calendar dates and summarizes applied bounds', async ({ page }) => {
  await page.goto('/data-grid?date-filter&active-filters&saved-query')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const start = grid.getByRole('textbox', { name: 'Start date for date', exact: true })
  const end = grid.getByRole('textbox', { name: 'End date for date', exact: true })
  const apply = grid.getByRole('button', { name: 'Apply date filter', exact: true })
  await expect(apply).toBeDisabled()
  await start.fill('2024-02-28')
  await end.fill('2024-02-30')
  await expect(end).toHaveAttribute('aria-invalid', 'true')
  await expect(apply).toBeDisabled()
  await expect(grid).toHaveAttribute('aria-rowcount', '30')

  await end.fill('2024-02-29')
  await end.press('Enter')
  await expect(grid).toHaveAttribute('aria-rowcount', '3')
  await expect(grid.getByRole('gridcell', { name: '2024-02-29', exact: true })).toBeVisible()
  const clear = page.getByRole('button', { name: 'Clear Date filter', exact: true })
  await expect(clear).toHaveAccessibleDescription('2024-02-28 to 2024-02-29')
  await start.fill('')
  await apply.click()
  await expect(grid).toHaveAttribute('aria-rowcount', '30')
  await expect(clear).toHaveAccessibleDescription('At most 2024-02-29')
  await page.getByRole('button', { name: 'Save query', exact: true }).click()
  await clear.click()
  await expect(clear).toHaveCount(0)
  await page.getByRole('button', { name: 'Restore query', exact: true }).click()
  await expect(end).toHaveValue('2024-02-29')
  await expect(clear).toHaveAccessibleDescription('At most 2024-02-29')
})

test('remote range filters reset paging and scope facets and matching selection', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined })
  })
  await page.goto('/data-grid-remote')
  const table = page.getByRole('table', { name: 'Remote people', exact: true })
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(table.getByRole('checkbox', { name: 'Select Person 0011', exact: true })).toBeEnabled()
  await table.getByRole('textbox', { name: 'Minimum points', exact: true }).fill('20')
  await table.getByRole('textbox', { name: 'Maximum points', exact: true }).fill('22')
  await table.getByRole('button', { name: 'Apply points filter', exact: true }).click()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 1')
  await expect(table).toHaveAttribute('aria-rowcount', '4')
  await table.getByRole('button', { name: 'Filter team', exact: true }).click()
  await expect(table.getByRole('checkbox', { name: 'Engineering (1)', exact: true })).toBeVisible()
  await table.getByRole('checkbox', { name: 'Design (1)', exact: true }).check()
  await expect(table).toHaveAttribute('aria-rowcount', '2')
  await expect(table.getByRole('checkbox', { name: 'Select Person 0022', exact: true })).toBeEnabled()

  await page.getByRole('button', { name: 'Select all matching people', exact: true }).click()
  const request = page.waitForRequest((entry) =>
    entry.method() === 'POST' && new URL(entry.url()).pathname === '/data-grid-people',
  )
  await page.getByRole('button', { name: 'Preview matching selection', exact: true }).click()
  const { searchParams } = new URL((await request).url())
  expect(searchParams.get('minPoints')).toBe('20')
  expect(searchParams.get('maxPoints')).toBe('22')
  expect(searchParams.getAll('team')).toEqual(['Design'])
  await expect(page.getByText('Server preview: 1 person', { exact: true })).toBeVisible()

  const csvResponse = page.waitForResponse((response) =>
    new URL(response.url()).searchParams.get('format') === 'csv',
  )
  await page.getByRole('button', { name: 'Save matching people as CSV', exact: true }).click()
  const csv = await (await csvResponse).text()
  expect(csv.trim().split(/\r?\n/)).toEqual(['Name,Team', 'Person 0022,Design'])
})

test('facet search narrows the choices without changing selection', async ({ page }) => {
  await page.goto('/data-grid?search-facet&active-filters')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const trigger = grid.getByRole('button', { name: 'Filter name', exact: true })
  await trigger.click()
  const search = grid.getByRole('textbox', { name: 'Search name choices', exact: true })
  const chosen = grid.getByRole('checkbox', { name: 'Person 0031 (1)', exact: true })
  await search.fill('PERSON 003')
  await expect(grid.getByRole('checkbox', { name: 'Person 0001 (1)', exact: true })).toHaveCount(0)
  await chosen.check()
  await expect(grid).toHaveAttribute('aria-rowcount', '2')
  await search.fill('no such choice')
  await expect(grid.getByText('No matching choices', { exact: true })).toBeVisible()
  await expect(chosen).toHaveCount(0)
  await expect(grid.getByRole('gridcell', { name: 'Person 0031', exact: true })).toBeVisible()
  await search.press('Escape')
  await expect(trigger).toBeFocused()
  await trigger.click()
  await expect(search).toHaveValue('')
  await expect(chosen).toBeChecked()
})

for (const mode of ['search-facet', 'custom-facet']) {
  test(`facet bulk actions update only matching choices in the ${mode} picker`, async ({ page }) => {
    await page.goto(`/data-grid?${mode}`)
    const grid = page.getByRole('grid', { name: 'People', exact: true })
    await grid.getByRole('button', { name: 'Filter name', exact: true }).click()
    const search = grid.getByRole('textbox', { name: 'Search name choices', exact: true })
    await search.fill('Person 0001')
    await grid.getByRole('checkbox', { name: 'Person 0001 (1)', exact: true }).check()
    const select = grid.getByRole('button', { name: 'Select matching choices', exact: true })
    const clear = grid.getByRole('button', { name: 'Clear matching choices', exact: true })
    await search.fill('Person 003')
    await select.click()
    await expect(grid).toHaveAttribute('aria-rowcount', '12')
    await expect(select).toBeDisabled()
    await expect(grid.getByRole('checkbox', { name: 'Person 0031 (1)', exact: true })).toBeChecked()

    await clear.click()
    await expect(grid).toHaveAttribute('aria-rowcount', '2')
    await expect(clear).toBeDisabled()
    await expect(grid.getByRole('checkbox', { name: 'Person 0031 (1)', exact: true })).not.toBeChecked()
    await search.fill('Person 0001')
    await expect(grid.getByRole('checkbox', { name: 'Person 0001 (1)', exact: true })).toBeChecked()
    await search.fill('No such choice')
    await expect(select).toBeDisabled()
    await expect(clear).toBeDisabled()
    await search.fill('   ')
    await expect(select).toHaveCount(0)
    await expect(clear).toHaveCount(0)
    await expect(grid).toHaveAttribute('aria-rowcount', '2')
  })
}

test('remote facets use server counts and reset paging when a choice changes', async ({
  page,
}) => {
  await page.goto('/data-grid-remote')
  const table = page.getByRole('table', { name: 'Remote people' })
  const pageStatus = page.getByTestId('data-grid-page')
  const pageOne = table.getByRole('checkbox', { name: 'Select Person 0001' })

  await expect(pageOne).toBeEnabled()
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(pageStatus).toHaveText('Page 2')
  await expect(table.getByRole('checkbox', { name: 'Select Person 0011' })).toBeEnabled()
  await table.getByRole('button', { name: 'Filter team' }).click()

  const filtered = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return url.pathname === '/data-grid-people' &&
      url.searchParams.get('team') === 'Engineering' &&
      url.searchParams.get('page') === '0'
  })
  await table.getByRole('checkbox', { name: 'Engineering (400)' }).check()
  expect((await (await filtered).json()).rowCount).toBe(400)
  await expect(pageStatus).toHaveText('Page 1')
  await expect(table.getByRole('checkbox', { name: 'Select Person 0002' })).toBeEnabled()
  await expect(pageOne).toHaveCount(0)

  await page.getByRole('textbox', { name: 'Search rows' }).fill('Person 0001')
  const engineering = table.getByRole('checkbox', { name: 'Engineering (0)' })
  await expect(engineering).toBeChecked()
  await expect(table.getByRole('checkbox', { name: 'Design (1)' })).toBeEnabled()
  await engineering.click()
  await expect(engineering).toHaveCount(0)
  await expect(pageOne).toBeEnabled()
})

test('the copy shortcut delegates the focused cell and honors app exclusions', async ({ page }) => {
  const writes: string[] = []
  await page.exposeFunction('recordGridCellCopy', (text: string) => writes.push(text))
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: Reflect.get(window, 'recordGridCellCopy') },
    })
  })
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await grid.getByRole('gridcell', { name: 'Person 0001', exact: true }).press('Control+c')
  await expect(page.getByText('Copied cell', { exact: true })).toHaveCount(1)
  expect(writes).toEqual(['Person 0001'])

  const row = grid.getByRole('row').filter({
    has: page.getByRole('gridcell', { name: 'Person 0001', exact: true }),
  })
  await row.getByRole('gridcell', { name: 'Design', exact: true }).press('Meta+c')
  await expect.poll(() => writes).toEqual(['Person 0001', 'Design'])
  await row.getByRole('gridcell', { name: '1', exact: true }).press('Meta+c')
  await grid.getByRole('textbox', { name: 'Minimum points', exact: true }).press('Control+c')
  expect(writes).toEqual(['Person 0001', 'Design'])
})

test('saves selected grid records as streamed CSV', async ({ page }) => {
  let saved: { name: string; type: string[]; chunks: string[] } | undefined
  await page.exposeFunction('recordGridSave', (result: typeof saved) => {
    saved = result
  })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async (options: { suggestedName: string; types: { accept: Record<string, string[]> }[] }) => ({
        createWritable: async () => {
          const chunks: string[] = []
          return {
            write: async (bytes: Uint8Array) => { chunks.push(new TextDecoder().decode(bytes)) },
            close: () => Reflect.get(window, 'recordGridSave')({
              name: options.suggestedName,
              type: options.types[0].accept['text/csv'],
              chunks,
            }),
            abort: async () => {},
          }
        },
      }),
    })
  })
  await page.goto('/data-grid')
  const save = page.getByRole('button', { name: 'Save selected rows as CSV' })
  await expect(save).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Select Person 0001', exact: true }).check()
  await save.click()
  await expect(page.getByText('Saved selected rows', { exact: true })).toBeVisible()
  expect(saved).toEqual({
    name: 'people.csv', type: ['.csv'], chunks: ['Name,Team\r\n', 'Person 0001,Design\r\n'],
  })
})

test('the local CSV cancel action discards a partial save', async ({ page }) => {
  const events: string[] = []
  const writeGate = Promise.withResolvers<void>()
  await page.exposeFunction('holdLocalCsvWrite', () => {
    events.push('write')
    return events.length === 2 ? writeGate.promise : undefined
  })
  await page.exposeFunction('recordLocalCsvEvent', (event: string) => { events.push(event) })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async () => ({
        createWritable: async () => ({
          write: () => Reflect.get(window, 'holdLocalCsvWrite')(),
          close: () => Reflect.get(window, 'recordLocalCsvEvent')('close'),
          abort: () => Reflect.get(window, 'recordLocalCsvEvent')('abort'),
        }),
      }),
    })
  })

  await page.goto('/data-grid')
  await page.getByRole('checkbox', { name: 'Select Person 0001', exact: true }).check()
  await page.getByRole('checkbox', { name: 'Select Person 0002', exact: true }).check()
  const save = page.getByRole('button', { name: 'Save selected rows as CSV', exact: true })
  await save.click()
  try {
    await expect.poll(() => events).toEqual(['write', 'write'])
    const progress = page.getByRole('progressbar', { name: 'CSV rows generated' })
    await expect(progress).toHaveAttribute('aria-valuenow', '1')
    await expect(progress).toHaveAttribute('aria-valuemax', '2')
    await page.getByRole('button', { name: 'Cancel selected CSV export', exact: true }).click()
  } finally {
    writeGate.resolve()
  }
  await expect(page.getByText('Save cancelled', { exact: true })).toBeVisible()
  expect(events).toEqual(['write', 'write', 'abort'])
  await expect(page.getByRole('progressbar', { name: 'CSV rows generated' })).toHaveCount(0)
  await expect(save).toBeEnabled()
})

test('a schema change during CSV save discards the partial file', async ({ page }) => {
  let finishWrite!: () => void
  const blockedWrite = new Promise<void>((resolve) => { finishWrite = resolve })
  const writes: string[] = []
  let aborted = false
  let committed = false
  await page.exposeFunction('holdGridExportWrite', (record: string) => {
    writes.push(record)
    return blockedWrite
  })
  await page.exposeFunction('abortGridExport', () => { aborted = true })
  await page.exposeFunction('commitGridExport', () => { committed = true })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async () => ({
        createWritable: async () => ({
          write: (bytes: Uint8Array) => Reflect.get(window, 'holdGridExportWrite')(new TextDecoder().decode(bytes)),
          close: () => Reflect.get(window, 'commitGridExport')(),
          abort: () => Reflect.get(window, 'abortGridExport')(),
        }),
      }),
    })
  })

  await page.goto('/data-grid')
  await page.getByRole('checkbox', { name: 'Select Person 0001', exact: true }).check()
  const save = page.getByRole('button', { name: 'Save selected rows as CSV' })
  try {
    await save.click()
    await expect.poll(() => writes).toEqual(['Name,Team\r\n'])
    const group = page.getByRole('button', { name: 'Group column headers' })
    await group.click()
    await expect(group).toHaveAttribute('aria-pressed', 'true')
  } finally {
    finishWrite()
  }
  await expect(page.getByText('Could not save selected rows', { exact: true })).toBeVisible()
  await expect(save).toBeEnabled()
  expect(writes).toEqual(['Name,Team\r\n'])
  expect(aborted).toBe(true)
  expect(committed).toBe(false)
})

for (const mode of ['csv-view', 'csv-report']) {
  test(`copies loaded selected rows and reports a clipboard failure with ${mode}`, async ({ page }) => {
    const writes: string[] = []
    await page.exposeFunction('recordGridClipboardWrite', (text: string) => {
      writes.push(text)
      if (writes.length > 1) throw new Error('Clipboard unavailable')
    })
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: Reflect.get(window, 'recordGridClipboardWrite'),
        },
      })
    })
    await page.goto(`/data-grid?${mode}`)
    if (mode === 'csv-report') {
      const grid = page.getByRole('grid', { name: 'People', exact: true })
      await expect(grid.locator('[role="columnheader"][data-grid-column="team"]')).toHaveCount(0)
    }
    const copy = page.getByRole('button', { name: 'Copy selected rows as CSV' })
    await expect(copy).toBeDisabled()
    await page.getByRole('checkbox', { name: 'Select Person 0001' }).check()
    await copy.click()
    await expect(page.getByText('Copied selected rows')).toBeVisible()
    expect(writes).toEqual([
      mode === 'csv-report' ? 'Team,Name\r\nDesign,Person 0001\r\n' : 'Name,Team\r\nPerson 0001,Design\r\n',
    ])

    await copy.click()
    await expect(page.getByText('Could not copy selected rows')).toBeVisible()
    expect(writes).toHaveLength(2)
    await expect(copy).toBeEnabled()
  })
}

test('copies matching records from a collapsed group without exporting its summary', async ({ page }) => {
  let clipboard = ''
  await page.exposeFunction('recordGroupedGridCsv', (value: string) => { clipboard = value })
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: Reflect.get(window, 'recordGroupedGridCsv') },
    })
  })
  await page.goto('/data-grid?csv-filtered-records')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  await page.getByRole('button', { name: 'Group team', exact: true }).click()
  await page.getByRole('textbox', { name: 'Search rows', exact: true }).fill('Person 0001')
  await expect(grid.getByRole('button', { name: /Expand Design/ })).toBeVisible()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Copy matching records as CSV', exact: true }).click()
  await expect(page.getByText('Copied matching records', { exact: true })).toBeVisible()
  expect(clipboard).toBe('Name,Team\r\nPerson 0001,Design\r\n')
})

for (const mode of ['default-page-jump', 'custom-page-jump']) {
  test(`the ${mode} page jump explains invalid entries and resets after page size changes`, async ({ page }) => {
    await page.goto(`/data-grid-remote?${mode}`)
    const jump = page.getByRole('textbox', { name: 'Jump to page', exact: true })
    const go = page.getByRole('button', { name: 'Go to page', exact: true })
    const pageNumber = page.getByTestId('data-grid-page')
    await expect(jump).toBeEnabled()

    await jump.fill('121')
    await expect(jump).toHaveAttribute('aria-invalid', 'true')
    await expect(jump).toHaveAccessibleDescription('Enter a page from 1 to 120.')
    await expect(go).toBeDisabled()
    await jump.press('Enter')
    await expect(pageNumber).toHaveText('Page 1')
    await jump.press('Escape')
    await expect(jump).toHaveValue('1')
    await expect(jump).toHaveAccessibleDescription('120 pages')

    await jump.fill('42')
    await page.getByRole('combobox', { name: 'Rows per page', exact: true }).selectOption('50')
    await expect(jump).toHaveAccessibleDescription('24 pages')
    await expect(jump).toHaveValue('1')
    await jump.fill('3')
    await jump.press('Enter')
    await expect(pageNumber).toHaveText('Page 3')
    await expect(page.getByRole('checkbox', { name: 'Select Person 0101', exact: true })).toBeEnabled()
    await page.getByRole('button', { name: 'Use cursor pagination', exact: true }).click()
    await expect(jump).toHaveCount(0)
  })
}

test('Previous recovers a remote page after a server total shrinks', async ({ page }) => {
  await page.route('**/data-grid-people?*', async (route) => {
    const requestedPage = new URL(route.request().url()).searchParams.get('page')
    if (requestedPage === '2') {
      await route.fulfill({ json: { rows: [], rowCount: 10 } })
    } else {
      await route.continue()
    }
  })
  await page.goto('/data-grid-remote')
  const next = page.getByRole('button', { name: 'Next page' })
  const previous = page.getByRole('button', { name: 'Previous page' })
  const pageNumber = page.getByTestId('data-grid-page')

  await next.click()
  await expect(pageNumber).toHaveText('Page 2')
  await next.click()
  await expect(pageNumber).toHaveText('Page 3')
  await expect(next).toBeDisabled()
  await previous.click()
  await expect(pageNumber).toHaveText('Page 1')
  await expect(page.getByRole('checkbox', { name: 'Select Person 0001' })).toBeEnabled()
})

test('the empty page can return directly to the latest last available page', async ({ page }) => {
  await page.route('**/data-grid-people?*', async (route) => {
    if (new URL(route.request().url()).searchParams.get('page') === '119') {
      await route.fulfill({ json: { rows: [], rowCount: 18 } })
    } else {
      await route.continue()
    }
  })
  await page.goto('/data-grid-remote')
  await page.getByRole('button', { name: 'Last page', exact: true }).click()
  await expect(page.getByText('No rows on this page', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Return to first page', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Return to last available page', exact: true }).click()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 2')
  await expect(page.getByRole('checkbox', { name: 'Select Person 0011', exact: true })).toBeEnabled()
})

test('a pinned row stays visible beside out-of-range page recovery', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('One.Storage.sandbox.people-query', JSON.stringify({
      version: 1,
      query: {
        sorting: [],
        columnFilters: [],
        pagination: { pageIndex: 90, pageSize: 25 },
      },
    }))
  })
  await page.goto('/data-grid?saved-query')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const pinned = grid.locator('[data-grid-pinned-rows="top"]')
    .getByRole('gridcell', { name: 'Person 0001', exact: true })
  await grid.getByRole('button', { name: 'Pin Person 0001 to top', exact: true }).click()
  await expect(pinned).toBeVisible()
  await page.getByRole('button', { name: 'Restore query', exact: true }).press('Enter')
  await expect(pinned).toBeVisible()
  await grid.getByRole('button', { name: 'Return to last available page', exact: true }).click()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 48')
  await expect(pinned).toBeVisible()
  await expect(grid.getByRole('gridcell', { name: 'Person 1176', exact: true })).toBeVisible()
})

test('open row details resize the virtual row and survive scrolling away', async ({ page }) => {
  await page.goto('/data-grid-variable')
  const grid = page.getByRole('grid', { name: 'People with variable row heights', exact: true })
  const toggle = grid.getByRole('button', { name: 'Details for Person 0001', exact: true })
  const detail = grid.getByRole('region', { name: 'Details for Person 0001', exact: true })
  const first = grid.getByRole('row').filter({
    has: page.getByRole('button', { name: 'Details for Person 0001', exact: true }),
  })
  const second = grid.getByRole('row').filter({
    has: page.getByRole('checkbox', { name: 'Select Person 0002', exact: true }),
  })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  const height = (await first.boundingBox())!.height
  const nextPosition = (await second.boundingBox())!.y
  await toggle.press('Enter')
  await expect(detail).toHaveText(/Member ID 1/)
  await expect.poll(async () => (await first.boundingBox())?.height ?? 0).toBeGreaterThan(height)
  await expect.poll(async () => (await second.boundingBox())?.y ?? 0).toBeGreaterThan(nextPosition)

  await page.getByRole('button', { name: 'Jump to end of people', exact: true }).click()
  await expect(toggle).toHaveCount(0)
  await page.getByRole('button', { name: 'Jump to start of people', exact: true }).click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(detail).toBeVisible()
  await toggle.press('Enter')
  await expect(detail).toHaveCount(0)
  await expect.poll(async () => (await first.boundingBox())?.height).toBe(height)
})

test('app control focuses a virtual row and column by stable IDs', async ({ page }) => {
  await page.goto('/data-grid-wide')
  const grid = page.getByRole('grid', { name: 'People metrics' })
  const control = grid.getByRole('button', { name: 'Flag 60 / metric 99' })
  const target = grid.getByRole('gridcell').filter({ has: page.getByRole('button', { name: 'Flag 60 / metric 99' }) })
  const focus = page.getByRole('button', { name: 'Focus Person 0060 Metric 99' })

  await expect(target).toHaveCount(0)
  await focus.click()
  await expect(target).toBeFocused()
  await page.keyboard.press('F2')
  await expect(control).toBeFocused()
  await page.keyboard.press('Escape')
  await page.keyboard.press('ArrowRight')
  await expect(grid.getByRole('gridcell', { name: '60 / metric 100' })).toBeFocused()
})

test('a pending virtual cell focus yields when focus moves to another control', async ({ page }) => {
  await page.goto('/data-grid-wide')
  const grid = page.getByRole('grid', { name: 'People metrics' })
  const requestFocus = page.getByRole('button', { name: 'Focus Person 0060 Metric 99' })
  const other = page.getByRole('button', { name: 'Jump to Metric 100' })
  const target = grid.getByRole('gridcell').filter({
    has: page.getByRole('button', { name: 'Flag 60 / metric 99' }),
  })

  await expect(target).toHaveCount(0)
  await requestFocus.evaluate((button) => {
    button.focus()
    button.click()
    button.parentElement?.querySelector('button')?.focus()
  })
  await expect(target).toHaveCount(1)
  await expect(other).toBeFocused()
})

test('hiding a focused column keeps focus on the same row', async ({ page }) => {
  await page.goto('/data-grid')
  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const row = grid.getByRole('row').filter({
    has: page.getByRole('gridcell', { name: 'Person 0001', exact: true }),
  })
  const team = row.getByRole('gridcell', { name: 'Design', exact: true })
  await team.focus()
  await expect(team).toBeFocused()
  await page.getByRole('button', { name: 'Hide team', exact: true }).evaluate((button) => button.click())
  await expect(team).toHaveCount(0)
  await expect(row.getByRole('gridcell', { name: '1', exact: true })).toBeFocused()
})

test('removing the focused row returns focus to the grid entry point', async ({ page }) => {
  await page.goto('/data-grid-edit')
  const grid = page.getByRole('grid', { name: 'Editable people' })
  const remove = grid.getByRole('button', { name: 'Remove Person 0001' })
  await remove.focus()
  await remove.press('Enter')
  await expect(remove).toHaveCount(0)
  await expect(grid).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(grid.getByRole('gridcell', { name: 'Edit Person 0002' })).toBeFocused()
})

test('opt-in removal recovery keeps focus in the nearest row and the same column', async ({ page }) => {
  await page.goto('/data-grid-edit?nearest-focus')
  const grid = page.getByRole('grid', { name: 'Editable people' })
  const remove = (person: string) => page.getByRole('button', { name: `Remove ${person}`, exact: true })
  const actions = (person: string) => grid.getByRole('gridcell').filter({ has: remove(person) })
  await remove('Person 0002').press('Enter')
  await expect(actions('Person 0003')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(actions('Person 0001')).toBeFocused()

  await page.getByRole('button', { name: 'Jump to last person', exact: true }).click()
  await remove('Person 0120').press('Enter')
  await expect(actions('Person 0119')).toBeFocused()
})

test('an app can recover focus to another row from the same team', async ({ page }) => {
  await page.goto('/data-grid-edit?team-focus&nearest-focus')
  const grid = page.getByRole('grid', { name: 'Editable people', exact: true })
  const remove = (person: string) => page.getByRole('button', { name: `Remove ${person}`, exact: true })
  await remove('Person 0002').press('Enter')
  await expect(remove('Person 0002')).toHaveCount(0)
  const teammateActions = grid.getByRole('gridcell').filter({ has: remove('Person 0005') })
  await expect(teammateActions).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(grid.getByRole('gridcell', { name: 'Edit Person 0005', exact: true })).toBeFocused()
})

test('selection reports rows outside the current view without treating virtual rows as hidden', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const count = page.getByTestId('data-grid-selection-count')
  const first = grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  const outside = page.getByText('1 outside this view', { exact: true })
  await first.check()
  await page.getByRole('button', { name: 'Jump to Person 1200', exact: true }).click()
  await expect(first).toHaveCount(0)
  await expect(count).toHaveText('1 selected')
  await expect(outside).toHaveCount(0)

  await page.getByRole('button', { name: 'Paginate rows', exact: true }).click()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(outside).toBeVisible()
  await grid.getByRole('checkbox', { name: 'Select Person 0026', exact: true }).check()
  await expect(count).toHaveText('2 selected')
  await expect(outside).toBeVisible()

  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  await search.fill('Person 1200')
  await expect(page.getByText('2 outside this view', { exact: true })).toBeVisible()
  await expect(count).toHaveText('2 selected')

  const clearView = page.getByRole('button', { name: 'Clear selection in this view', exact: true })
  await expect(clearView).toBeDisabled()
  await search.fill('Person 0026')
  await expect(clearView).toBeEnabled()
  await clearView.press('Enter')
  await expect(clearView).toBeFocused()
  await expect(clearView).toBeDisabled()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0026', exact: true })).not.toBeChecked()
  await expect(count).toHaveText('1 selected')
  await search.fill('')
  await expect(first).toBeChecked()
})

test('keyboard Select current page preserves off-page selections and input shortcuts', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const count = page.getByTestId('data-grid-selection-count')
  await page.getByRole('button', { name: 'Paginate rows', exact: true }).click()

  const filter = grid.getByRole('textbox', { name: 'Minimum points', exact: true })
  await filter.press('Control+a')
  await expect(filter).toBeFocused()
  await expect(count).toHaveText('0 selected')

  await expect(grid).toHaveAttribute('aria-keyshortcuts', 'Control+A Meta+A')
  await grid.press('Control+a')
  await expect(count).toHaveText('25 selected')
  await expect(grid.getByRole('checkbox', { name: 'Select current page' })).toBeChecked()

  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await grid.getByRole('gridcell', { name: 'Person 0026', exact: true }).press('Meta+a')
  await expect(count).toHaveText('50 selected')
  await page.getByRole('button', { name: 'Previous page', exact: true }).click()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeChecked()
})

test('Shift+Space selects an inclusive range in the controlled grid', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const select = (row: string) => grid.getByRole('checkbox', { name: `Select Person ${row}` })

  await grid.press('Enter')
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Shift+Space')

  for (const row of ['0001', '0002', '0003']) {
    await expect(select(row)).toBeChecked()
  }
  await expect(select('0004')).not.toBeChecked()
})

test('Shift-click and Shift+Space select and clear ranges from the same anchor', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const select = (row: string) => grid.getByRole('checkbox', { name: `Select Person ${row}` })

  await select('0001').click()
  await select('0004').click()
  await select('0002').click({ modifiers: ['Shift'] })
  for (const row of ['0002', '0003', '0004']) {
    await expect(select(row)).toBeChecked()
  }
  await expect(select('0001')).toBeChecked()

  await grid.getByRole('gridcell', { name: 'Select Person 0006' }).focus()
  await page.keyboard.press('Shift+Space')
  await expect(select('0005')).toBeChecked()
  await expect(select('0006')).toBeChecked()
  await page.keyboard.press('Shift+Space')
  for (const row of ['0004', '0005', '0006']) {
    await expect(select(row)).not.toBeChecked()
  }
  await expect(select('0002')).toBeChecked()
  await expect(select('0003')).toBeChecked()

  await select('0002').click({ modifiers: ['Shift'] })
  await expect(select('0002')).not.toBeChecked()
  await expect(select('0003')).not.toBeChecked()
  await expect(select('0001')).toBeChecked()
})

test('a focused grid cell accepts plain text and leaves nested editors in control', async ({ page }) => {
  await page.goto('/data-grid-edit?dirty-edit')
  const grid = page.getByRole('grid', { name: 'Editable people', exact: true })
  const cell = grid.getByRole('gridcell', { name: 'Edit Person 0001', exact: true })
  const draft = grid.getByRole('textbox', { name: 'Draft name' })
  const dispatchPaste = (target: typeof cell, text: string) =>
    target.evaluate((element, value) => {
      const clipboardData = Reflect.construct(Reflect.get(globalThis, 'DataTransfer'), []) as {
        setData(type: string, value: string): void
      }
      clipboardData.setData('text/plain', value)
      const event = Reflect.construct(Reflect.get(globalThis, 'ClipboardEvent'), [
        'paste', { bubbles: true, cancelable: true },
      ])
      Object.defineProperty(event, 'clipboardData', { value: clipboardData })
      return element.dispatchEvent(event as Event)
    }, text)

  expect(await dispatchPaste(cell, 'Unfocused paste')).toBe(true)
  await cell.focus()
  expect(await dispatchPaste(cell, '')).toBe(true)
  await expect.poll(() => dispatchPaste(cell, '  Updated person  ')).toBe(false)
  await expect(draft).toHaveValue('  Updated person  ')
  await expect(draft).toBeFocused()
  await expect(page.getByTestId('unsaved-edit')).toBeVisible()
  expect(await dispatchPaste(draft, 'Input-owned paste')).toBe(true)
  await draft.press('Enter')
  await expect(grid.getByRole('button', { name: 'Edit Updated person', exact: true })).toBeVisible()
  await expect(page.getByTestId('unsaved-edit')).toHaveCount(0)
})

test('Chromium pastes text from its clipboard into a focused grid cell', async ({
  page, context, browserName,
}) => {
  test.skip(browserName !== 'chromium', 'This clipboard permission API is available in Chromium')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/data-grid-edit')
  await page.evaluate(async () => {
    await Reflect.get(navigator, 'clipboard').writeText('From the clipboard')
  })
  const grid = page.getByRole('grid', { name: 'Editable people', exact: true })
  const cell = grid.getByRole('gridcell', { name: 'Edit Person 0001', exact: true })
  await cell.press('ControlOrMeta+v')
  await expect(grid.getByRole('textbox', { name: 'Draft name' })).toHaveValue('From the clipboard')
})

test('F2 starts an app-owned editor and falls back to an inline control', async ({ page }) => {
  await page.goto('/data-grid-edit?direct-edit')
  const grid = page.getByRole('grid', { name: 'Editable people' })
  const first = grid.getByRole('gridcell', { name: 'Person 0001', exact: true })
  const draft = grid.getByRole('textbox', { name: 'Draft name' })

  await grid.press('Enter')
  await expect(first).toBeFocused()
  await expect(first.getByRole('button')).toHaveCount(0)
  await first.press('F2')
  await expect(draft).toBeFocused()
  await draft.fill('Edited directly')
  await draft.press('Escape')
  await expect(first).toBeFocused()
  await expect(draft).toHaveCount(0)

  await first.press('ArrowDown')
  const second = grid.getByRole('gridcell', { name: 'Edit Person 0002', exact: true })
  await expect(second).toBeFocused()
  await second.press('F2')
  await expect(second.getByRole('button', { name: 'Edit Person 0002', exact: true })).toBeFocused()
})

test('keyboard editing retains an invalid draft and restores focus after save', async ({ page }) => {
  await page.goto('/data-grid-edit')
  const grid = page.getByRole('grid', { name: 'Editable people' })
  await grid.press('Enter')
  await page.keyboard.press('F2')
  await page.keyboard.press('Enter')
  const input = grid.getByRole('textbox', { name: 'Draft name' })

  await expect(input).toBeFocused()
  await input.fill('x')
  await input.press('Enter')
  await expect(grid.getByRole('alert')).toHaveText('Enter at least two characters')
  await expect(input).toBeFocused()
  await expect(input).toHaveAttribute('aria-invalid', 'true')
  await input.fill('Edited with keyboard')
  await input.press('Enter')
  await expect(grid.getByRole('gridcell', { name: 'Edit Edited with keyboard' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(grid.getByRole('gridcell', { name: 'Edit Person 0002' })).toBeFocused()
})

test('cell dirty state follows edits, reversions, failed saves, and cancellation', async ({ page }) => {
  await page.goto('/data-grid-edit?dirty-edit')
  const unsaved = page.getByTestId('unsaved-edit')
  await page.getByRole('button', { name: 'Edit Person 0001', exact: true }).click()
  const draft = page.getByRole('textbox', { name: 'Draft name' })
  await expect(unsaved).toHaveCount(0)
  await draft.fill('A')
  await expect(unsaved).toBeVisible()
  await draft.fill('Person 0001')
  await expect(unsaved).toHaveCount(0)
  await draft.fill('A')
  await page.getByRole('button', { name: 'Save name', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('Enter at least two characters')
  await expect(unsaved).toBeVisible()
  await page.getByRole('button', { name: 'Cancel edit' }).click()
  await expect(unsaved).toHaveCount(0)
})

test('a cell editor can use app equality rules to report unsaved changes', async ({ page }) => {
  await page.goto('/data-grid-edit?dirty-edit&trim-dirty')
  const unsaved = page.getByTestId('unsaved-edit')
  await page.getByRole('button', { name: 'Edit Person 0001', exact: true }).click()
  const draft = page.getByRole('textbox', { name: 'Draft name' })
  await draft.fill('Person 0001 revised')
  await expect(unsaved).toBeVisible()
  await draft.fill('  Person 0001  ')
  await expect(unsaved).toHaveCount(0)
})

test('canceling an edit settles its save before an unresponsive handler returns', async ({ page }) => {
  await page.clock.install()
  await page.goto('/data-grid-edit?save-result')
  await page.getByRole('button', { name: 'Edit Person 0001', exact: true }).click()
  await page.getByRole('textbox', { name: 'Draft name' }).fill('Canceled name')
  await page.getByRole('button', { name: 'Save name', exact: true }).click()
  await expect(page.getByText('Waiting for save', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel edit' }).click()
  await expect(page.getByText('Save ended without applying', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Edit Person 0002', exact: true }).click()
  await page.clock.runFor(31_000)
  await expect(page.getByRole('textbox', { name: 'Draft name' })).toHaveValue('Person 0002')
  await expect(page.getByRole('button', { name: 'Edit Person 0001', exact: true })).toBeVisible()
})

test('a completed save leaves focus on a control the user moved to', async ({ page }) => {
  await page.goto('/data-grid-edit')
  const grid = page.getByRole('grid', { name: 'Editable people' })
  await grid.getByRole('button', { name: 'Edit Person 0001' }).click()
  const input = grid.getByRole('textbox', { name: 'Draft name' })
  const jump = page.getByRole('button', { name: 'Jump to first person' })

  await input.fill('Edited without focus change')
  await input.press('Enter')
  await jump.focus()
  await expect(grid.getByRole('button', { name: 'Edit Edited without focus change' })).toBeVisible()
  await expect(jump).toBeFocused()
})

test('tree pages count expanded descendants when numbering rows', async ({ page }) => {
  await page.goto('/data-grid-tree?page-by-branch')
  const tree = page.getByRole('treegrid', { name: 'Projects' })
  const archive = tree.getByRole('row').filter({ has: page.getByTestId('project-archive') })
  const review = tree.getByRole('row').filter({ has: page.getByTestId('project-review') })
  const next = page.getByRole('button', { name: 'Next page', exact: true })

  await tree.getByRole('button', { name: 'Expand Launch (2)', exact: true }).click()
  await tree.getByRole('button', { name: 'Expand Website (1)', exact: true }).click()
  await expect(review).toHaveAttribute('aria-rowindex', '4')
  await expect(review).toHaveAttribute('aria-posinset', '1')
  await expect(review).toHaveAttribute('aria-setsize', '1')
  const announcement = tree.getByRole('row').filter({ has: page.getByTestId('project-announce') })
  await expect(announcement).toHaveAttribute('aria-posinset', '2')
  await expect(announcement).toHaveAttribute('aria-setsize', '2')
  await expect(tree).toHaveAttribute('aria-rowcount', '6')
  await next.click()
  await expect(archive).toHaveAttribute('aria-rowindex', '6')
  await expect(archive).toHaveAttribute('aria-posinset', '2')
  await expect(archive).toHaveAttribute('aria-setsize', '2')
  await expect(tree).toHaveAttribute('aria-rowcount', '6')

  await page.getByRole('button', { name: 'Previous page', exact: true }).click()
  await tree.getByRole('button', { name: 'Collapse Launch (2)', exact: true }).click()
  await next.click()
  await expect(archive).toHaveAttribute('aria-rowindex', '3')
  await expect(tree).toHaveAttribute('aria-rowcount', '3')
})

test('a server tree uses supplied sibling positions and omits invalid metadata', async ({ page }) => {
  await page.goto('/data-grid-tree?server-tree-position')
  const tree = page.getByRole('treegrid', { name: 'Projects' })
  const launch = tree.getByRole('row').filter({ has: page.getByTestId('project-launch') })
  const archive = tree.getByRole('row').filter({ has: page.getByTestId('project-archive') })
  await expect(launch).toHaveAttribute('aria-posinset', '21')
  await expect(launch).toHaveAttribute('aria-setsize', '-1')
  await expect(archive).not.toHaveAttribute('aria-posinset')
  await expect(archive).not.toHaveAttribute('aria-setsize')
})

test('a stale cell save keeps the draft and the latest server value', async ({ page }) => {
  await page.goto('/data-grid-edit?save-conflict')
  await page.getByRole('button', { name: 'Edit Person 0001', exact: true }).click()
  const draft = page.getByRole('textbox', { name: 'Draft name' })
  await draft.fill('Local edit')
  await page.getByRole('button', { name: 'Simulate server update' }).click()
  await page.getByRole('button', { name: 'Save name', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('This name changed while you were editing')
  await expect(draft).toHaveValue('Local edit')

  await page.getByRole('button', { name: 'Cancel edit', exact: true }).click()
  await page.getByRole('button', { name: 'Edit Updated on server', exact: true }).click()
  await draft.fill('Reviewed edit')
  await page.getByRole('button', { name: 'Save name', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Edit Reviewed edit', exact: true })).toBeVisible()
})

test('a tree restores saved open branches after reload', async ({ page }) => {
  await page.goto('/data-grid-tree?save-expansion')
  const tree = page.getByRole('treegrid', { name: 'Projects' })
  const review = tree.getByRole('gridcell', { name: 'Accessibility review', exact: true })

  await tree.getByRole('button', { name: 'Expand Launch (2)', exact: true }).click()
  await tree.getByRole('button', { name: 'Expand Website (1)', exact: true }).click()
  await expect(review).toBeVisible()
  await page.getByRole('button', { name: 'Save open branches', exact: true }).click()
  await expect(page.getByText('Saved open branches', { exact: true })).toBeVisible()

  await page.reload()
  await expect(tree.getByRole('button', { name: 'Expand Launch (2)', exact: true })).toBeVisible()
  await expect(review).toHaveCount(0)
  await page.getByRole('button', { name: 'Restore open branches', exact: true }).click()
  await expect(review).toBeVisible()
  await expect(tree.getByRole('button', { name: 'Expand Archive', exact: true })).toBeVisible()
})

test('revealing a loaded tree record expands its ancestors and focuses its cell', async ({ page }) => {
  await page.goto('/data-grid-tree?reveal-branch')
  const tree = page.getByRole('treegrid', { name: 'Projects' })
  const review = tree.getByRole('gridcell', { name: 'Accessibility review', exact: true })
  await expect(review).toHaveCount(0)
  await page.getByRole('button', { name: 'Go to Accessibility review', exact: true }).click()
  await expect(tree.getByRole('gridcell', { name: /Launch/ })).toHaveAttribute('aria-expanded', 'true')
  await expect(tree.getByRole('gridcell', { name: /Website/ })).toHaveAttribute('aria-expanded', 'true')
  await expect(tree.getByRole('gridcell', { name: /Archive/ })).toHaveAttribute('aria-expanded', 'false')
  await expect(review).toBeFocused()
})

test('treegrid exposes hierarchy levels and toggles the focused parent with Enter', async ({ page }) => {
  await page.goto('/data-grid-tree')
  const tree = page.getByRole('treegrid', { name: 'Projects' })
  const launch = tree.getByRole('gridcell', { name: /Launch/ })
  const website = tree.getByRole('gridcell', { name: /Website/ })
  const review = tree.getByRole('gridcell', { name: 'Accessibility review' })

  await expect(launch).toHaveAttribute('aria-expanded', 'false')
  await expect(website).toHaveCount(0)
  await tree.press('Enter')
  await expect(launch).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(launch).toHaveAttribute('aria-expanded', 'true')
  await expect(tree.getByRole('row').filter({ hasText: 'Website' })).toHaveAttribute('aria-level', '2')

  await page.keyboard.press('ArrowDown')
  await expect(website).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(tree.getByRole('row').filter({ hasText: 'Accessibility review' })).toHaveAttribute('aria-level', '3')
  await expect(review).not.toHaveAttribute('aria-expanded', /./)
  expect(await review.evaluate((cell) => getComputedStyle(cell).paddingInlineStart)).toBe('38px')

  await page.keyboard.press('Enter')
  await expect(review).toHaveCount(0)
  await expect(website).toHaveAttribute('aria-expanded', 'false')
})

for (const direction of ['ltr', 'rtl']) {
  test(`treegrid arrows navigate branches and ordinary cells in ${direction}`, async ({ page }) => {
    await page.goto(direction === 'rtl' ? '/data-grid-tree?rtl' : '/data-grid-tree')
    const tree = page.getByRole('treegrid', { name: 'Projects' })
    const launch = tree.getByRole('gridcell', { name: /Launch/ })
    const website = tree.getByRole('gridcell', { name: /Website/ })
    const review = tree.getByRole('gridcell', { name: 'Accessibility review' })
    const owner = tree.getByRole('gridcell', { name: 'Design', exact: true })
    const towardEnd = direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const towardStart = direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'

    await tree.press('Enter')
    await expect(launch).toBeFocused()
    await page.keyboard.press(towardEnd)
    await expect(launch).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press(towardEnd)
    await expect(website).toBeFocused()
    await page.keyboard.press(towardEnd)
    await expect(website).toHaveAttribute('aria-expanded', 'true')
    await page.keyboard.press(towardEnd)
    await expect(review).toBeFocused()
    await page.keyboard.press(towardEnd)
    await expect(owner).toBeFocused()
    await page.keyboard.press(towardStart)
    await expect(review).toBeFocused()
    await page.keyboard.press(towardStart)
    await expect(website).toBeFocused()
    await page.keyboard.press(towardStart)
    await expect(website).toHaveAttribute('aria-expanded', 'false')
    await page.keyboard.press(towardStart)
    await expect(launch).toBeFocused()
    await page.keyboard.press(towardStart)
    await expect(launch).toHaveAttribute('aria-expanded', 'false')
  })
}

test('collapsing a branch recovers focus to its visible ancestor', async ({ page }) => {
  await page.goto('/data-grid-tree')
  const tree = page.getByRole('treegrid', { name: 'Projects' })
  await tree.getByRole('button', { name: 'Expand Launch (2)', exact: true }).click()
  await tree.getByRole('button', { name: 'Expand Website (1)', exact: true }).click()
  const review = tree.getByRole('gridcell', { name: 'Accessibility review', exact: true })
  await review.focus()
  await expect(review).toBeFocused()
  const collapse = tree.getByRole('button', { name: 'Collapse Launch (2)', exact: true })
  await collapse.evaluate((button) => button.click())
  await expect(review).toHaveCount(0)
  await expect(tree.getByRole('gridcell', { name: /Launch/ })).toBeFocused()
})

test('bulk expansion expands and collapses the grouped rows', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await page.getByRole('button', { name: 'Column settings' }).click()
  const expand = page.getByRole('button', { name: 'Expand all', exact: true })
  const collapse = page.getByRole('button', { name: 'Collapse all', exact: true })
  await expect(expand).toBeDisabled()
  await page.getByRole('button', { name: 'Group team', exact: true }).click()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toHaveCount(0)
  await expand.click()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toHaveCount(1)
  await expect(expand).toBeDisabled()
  await collapse.click()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toHaveCount(0)
  await expect(collapse).toBeDisabled()
})

test('a lazy tree branch can close during loading, retry and reopen from cache', async ({ page }) => {
  await page.goto('/data-grid-tree')
  const tree = page.getByRole('treegrid', { name: 'Projects' })
  const open = tree.getByRole('button', { name: 'Expand Archive', exact: true })
  const close = tree.getByRole('button', { name: 'Collapse Archive', exact: true })
  const loading = tree.getByTestId('archive-loading')
  const child = tree.getByTestId('project-handoff')

  await open.click()
  await expect(loading).toBeVisible()
  await close.click()
  await expect(loading).toHaveCount(0)
  await expect(child).toHaveCount(0)

  await tree.getByRole('gridcell', { name: /Archive/ }).focus()
  await page.keyboard.press('Enter')
  await expect(tree.getByRole('alert')).toHaveText('Could not load archive')
  await tree.getByRole('button', { name: 'Retry archive' }).click()
  await expect(loading).toBeVisible()
  await expect(child).toHaveText('Release handoff')

  await tree.getByRole('button', { name: 'Collapse Archive (1)' }).click()
  await expect(child).toHaveCount(0)
  await tree.getByRole('button', { name: 'Expand Archive (1)' }).click()
  await expect(child).toBeVisible()
  await expect(loading).toHaveCount(0)
})

for (const mode of ['default-width', 'custom-width']) {
  test(`the ${mode} editor applies exact widths and discards invalid or cancelled drafts`, async ({ page }) => {
    await page.goto(`/data-grid-layout?${mode}`)
    const table = page.getByRole('table', { name: 'People layout', exact: true })
    const input = page.getByRole('textbox', { name: 'Width of name in pixels', exact: true })
    const apply = page.getByRole('button', { name: 'Apply name width', exact: true })
    const header = table.locator('[role="columnheader"][data-grid-column="name"]')
    await expect(input).toHaveValue('160')
    await expect(page.getByRole('textbox', { name: 'Width of points in pixels', exact: true })).toHaveCount(0)

    await input.fill('208')
    await input.press('Enter')
    await expect(header).toHaveCSS('width', '208px')
    await expect(input).toBeFocused()

    await input.fill('999')
    await apply.press('Enter')
    await expect(apply).toBeFocused()
    await expect(apply).toBeDisabled()
    await expect(input).toHaveValue('260')
    await expect(header).toHaveCSS('width', '260px')

    await input.fill('invalid')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(apply).toBeDisabled()
    await input.press('Escape')
    await expect(input).toHaveValue('260')
    await expect(header).toHaveCSS('width', '260px')
    await expect(input).not.toHaveAttribute('aria-invalid', 'true')

    await input.fill('220')
    await page.getByRole('button', { name: 'Forget saved layout' }).click()
    await expect(header).toHaveCSS('width', '160px')
    await expect(input).toHaveValue('160')
    await expect(apply).toBeDisabled()
  })
}

test('resetting one column width preserves other widths and pinning', async ({ page }) => {
  await page.goto('/data-grid')
  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  const settings = page.getByRole('region', { name: 'People column settings' })
  const reset = settings.getByRole('button', { name: 'Reset name width', exact: true })
  const widen = (column: string, width: number) => settings.getByRole('button', {
    name: `Widen ${column}, current width ${width} pixels`,
    exact: true,
  })
  const pin = settings.getByRole('button', { name: 'Pin name left', exact: true })
  await expect(reset).toBeDisabled()
  await widen('name', 260).click()
  await widen('team', 260).click()
  await pin.click()
  await expect(widen('name', 270)).toBeEnabled()
  await expect(widen('team', 270)).toBeEnabled()
  await reset.press('Enter')

  await expect(reset).toBeFocused()
  await expect(reset).toBeDisabled()
  await expect(widen('name', 260)).toBeEnabled()
  await expect(widen('team', 270)).toBeEnabled()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
})

test('restoring a saved grid view restores search and column visibility together', async ({ page }) => {
  await page.goto('/data-grid-layout?saved-view')
  const table = page.getByRole('table', { name: 'People layout', exact: true })
  const team = table.locator('[role="columnheader"][data-grid-column="team"]')
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  await expect(team).toBeVisible()
  await search.fill('Person 0004')
  await page.getByRole('button', { name: 'Hide team', exact: true }).click()
  await page.getByRole('button', { name: 'Save grid view', exact: true }).click()
  await expect(page.getByText('Saved grid view', { exact: true })).toBeVisible()
  await page.reload()
  await expect(team).toBeVisible()
  await expect(search).toHaveValue('')
  await page.getByRole('button', { name: 'Restore grid view', exact: true }).click()
  await expect(page.getByText('Restored grid view', { exact: true })).toBeVisible()
  await expect(team).toHaveCount(0)
  await expect(search).toHaveValue('Person 0004')
  await expect(table.getByRole('cell', { name: 'Person 0004', exact: true })).toBeVisible()
})

test('column preferences survive a reload and can be cleared', async ({ page }) => {
  await page.goto('/data-grid-layout')
  const grid = page.getByRole('table', { name: 'People layout' })
  const headers = () => grid.getByRole('columnheader').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-grid-column')),
  )
  const movePoints = page.getByRole('button', { name: 'Move points earlier' })
  const pinName = page.getByRole('button', { name: 'Pin name right' })

  await movePoints.click()
  await movePoints.click()
  await pinName.click()
  await page.getByRole('button', { name: 'Hide team' }).click()
  const resizeName = grid.getByRole('button', { name: 'Resize name', exact: true })
  await resizeName.press('ArrowRight')
  await resizeName.press('ArrowRight')
  await page.getByRole('button', { name: 'Save column layout' }).click()
  await expect(page.getByTestId('column-layout-status')).toHaveText('Saved column layout')

  await page.reload()
  await expect.poll(headers).toEqual(['points', 'name'])
  await expect(pinName).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Widen name, current width 180 pixels' })).toBeEnabled()
  await pinName.click()
  await expect.poll(headers).toEqual(['points', 'name'])

  const reset = page.getByRole('button', { name: 'Reset columns', exact: true })
  await reset.press('Enter')
  await expect.poll(headers).toEqual(['name', 'team', 'points'])
  await expect(reset).toBeFocused()
  await expect(page.getByRole('button', { name: 'Widen name, current width 160 pixels' })).toBeEnabled()
  await page.reload()
  await expect.poll(headers).toEqual(['points', 'name'])

  await page.getByRole('button', { name: 'Forget saved layout' }).click()
  await expect.poll(headers).toEqual(['name', 'team', 'points'])
  await page.reload()
  await expect.poll(headers).toEqual(['name', 'team', 'points'])
  await expect(pinName).toHaveAttribute('aria-pressed', 'false')
})

test('a new column keeps its default slot when saved preferences move existing columns', async ({ page }) => {
  await page.goto('/data-grid-layout')
  await page.getByRole('button', { name: 'Move team earlier', exact: true }).click()
  await page.getByRole('button', { name: 'Save column layout', exact: true }).click()
  await expect(page.getByTestId('column-layout-status')).toHaveText('Saved column layout')

  await page.goto('/data-grid-layout?added-column')
  const grid = page.getByRole('table', { name: 'People layout', exact: true })
  const headers = () => grid.getByRole('columnheader').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-grid-column')),
  )
  await expect.poll(headers).toEqual(['team', 'id', 'name', 'points'])
  await page.getByRole('button', { name: 'Forget saved layout', exact: true }).click()
  await expect.poll(headers).toEqual(['name', 'id', 'team', 'points'])
})

test('a new pinned column keeps its default position on the pinned edge', async ({ page }) => {
  await page.goto('/data-grid-layout')
  const pinName = page.getByRole('button', { name: 'Pin name left', exact: true })
  await pinName.click()
  await expect(pinName).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Save column layout', exact: true }).click()
  await expect(page.getByTestId('column-layout-status')).toHaveText('Saved column layout')

  await page.goto('/data-grid-layout?pinned-column')
  const grid = page.getByRole('table', { name: 'People layout', exact: true })
  const headers = () => grid.getByRole('columnheader').evaluateAll((cells) =>
    cells.map((cell) => cell.getAttribute('data-grid-column')),
  )
  await expect.poll(headers).toEqual(['id', 'name', 'team', 'points'])
  await expect(page.getByRole('button', { name: 'Pin id left', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(pinName).toHaveAttribute('aria-pressed', 'true')
})

test('stored column preferences preserve app-owned fixed widths', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('One.Storage.sandbox.people-column-layout', JSON.stringify({
      version: 1,
      knownColumnIds: ['name', 'team', 'points'],
      layout: { columnSizing: { name: 180, points: 250 } },
    }))
  })
  await page.goto('/data-grid-layout')
  const table = page.getByRole('table', { name: 'People layout' })
  await expect(table.locator('[role="columnheader"][data-grid-column="points"]')).toHaveCSS('width', '110px')
  await expect(page.getByRole('button', { name: /^(Resize|Widen|Narrow) points/i })).toHaveCount(0)
  await expect(table.locator('[role="columnheader"][data-grid-column="name"]')).toHaveCSS('width', '180px')
})

test('invalid stored column preferences leave the default grid usable', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('One.Storage.sandbox.people-column-layout', '{broken')
  })
  await page.goto('/data-grid-layout')
  await expect(page.getByTestId('column-layout-status')).toHaveText('Could not restore column layout')
  await expect(page.getByRole('columnheader', { name: 'Team' })).toBeVisible()
  await page.getByRole('button', { name: 'Hide team' }).click()
  await expect(page.getByRole('columnheader', { name: 'Team' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Save column layout' }).click()
  await expect(page.getByTestId('column-layout-status')).toHaveText('Saved column layout')
})

test('grid drag handles sort across virtual windows and pause when sorted', async ({ page }) => {
  await page.goto('/data-grid-reorder')
  const grid = page.getByRole('grid', { name: 'Reorder people' })
  const source = grid.getByRole('button', { name: 'Drag Person 0001', exact: true })
  const last = grid.getByRole('gridcell', { name: 'Person 0120', exact: true })

  await expect(last).toHaveCount(0)
  await source.focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('End')
  await expect(last).toBeVisible()
  await expect(source).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('grid-drag-announcement')).toHaveText(
    'Moved Person 0001 to position 120 with keyboard',
  )
  await expect(source).toBeFocused()
  expect(await grid.getByRole('button', { name: /^Drag Person/ }).count()).toBeLessThan(25)

  await grid.getByRole('button', { name: 'Name', exact: true }).click()
  await expect(grid.getByRole('button', { name: /^Drag Person/ }).first()).toBeDisabled()
})

test('pointer drag scrolls the grid beyond its initial row window', async ({ page }) => {
  await page.goto('/data-grid-reorder')
  const grid = page.getByRole('grid', { name: 'Reorder people' })
  const source = grid.getByRole('button', { name: 'Drag Person 0001', exact: true })
  const destination = grid.getByRole('gridcell', { name: 'Person 0015', exact: true })
  const announcement = page.getByTestId('grid-drag-announcement')

  await expect(destination).toHaveCount(0)
  const handle = await source.boundingBox()
  const viewport = await grid.boundingBox()

  if (!handle || !viewport) throw new Error('Could not measure the sortable grid')
  const x = handle.x + handle.width / 2
  const y = viewport.y + viewport.height - 8

  await page.mouse.move(x, handle.y + handle.height / 2)
  await page.mouse.down()
  try {
    await page.mouse.move(x, y, { steps: 12 })
    await expect(destination).toBeInViewport()
  } finally {
    await page.mouse.up()
  }

  await expect.poll(async () => {
    const text = await announcement.textContent()
    return Number(/position (\d+) with pointer/.exec(text ?? '')?.[1])
  }).toBeGreaterThanOrEqual(15)
})

test('a protected row keeps its position across drag and move controls', async ({ page }) => {
  await page.goto('/data-grid-reorder')
  const grid = page.getByRole('grid', { name: 'Reorder people' })
  await page.getByRole('button', { name: 'Keep Person 0002 in place' }).click()

  await expect(grid.getByRole('button', { name: 'Drag Person 0002' })).toBeDisabled()
  await expect(grid.getByRole('button', { name: 'Move Person 0001 later' })).toBeDisabled()
  await expect(grid.getByRole('button', { name: 'Move Person 0003 earlier' })).toBeDisabled()

  await grid.getByRole('button', { name: 'Drag Person 0001' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('grid-drag-announcement')).toHaveText('')

  await grid.getByRole('button', { name: 'Move Person 0003 later' }).click()
  await expect(page.getByTestId('grid-drag-announcement')).toHaveText('Moved Person 0003 to position 4 with action')
  await expect(grid.getByRole('row').filter({ has: page.getByRole('gridcell', { name: 'Person 0002', exact: true }) })).toHaveAttribute('aria-rowindex', '3')
})

test('row drag announces pickup, preview and cancellation without changing order', async ({ page }) => {
  await page.goto('/data-grid-reorder')
  const grid = page.getByRole('grid', { name: 'Reorder people' })
  const status = grid.getByRole('status')
  const source = grid.getByRole('button', { name: 'Drag Person 0001' })

  await source.focus()
  await page.keyboard.press('Enter')
  await expect(status).toHaveText('Picked up Person 0001, position 1 of 120')
  await page.keyboard.press('ArrowDown')
  await expect(status).toHaveText('Person 0001, position 2 of 120')
  await page.keyboard.press('Escape')
  await expect(status).toHaveText('Canceled moving Person 0001')
  await expect(source).toBeFocused()
  await expect(page.getByTestId('grid-drag-announcement')).toHaveText('')
  await expect(grid.getByRole('row').filter({
    has: page.getByRole('gridcell', { name: 'Person 0001', exact: true }),
  })).toHaveAttribute('aria-rowindex', '2')
})

test('Tab stays within the active row and then leaves the grid in either direction', async ({ page }) => {
  await page.goto('/data-grid')
  await page.getByRole('button', { name: 'Paginate rows' }).click()
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const selected = grid.getByRole('checkbox', { name: 'Select Person 0001' })
  const firstAction = grid.getByRole('button', { name: 'Pin Person 0001 to top' })
  const lastAction = grid.getByRole('button', { name: 'Inspect Person 0001' })

  await grid.press('Enter')
  await page.keyboard.press('Tab')
  await expect(selected).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(firstAction).toBeFocused()

  await lastAction.focus()
  await page.keyboard.press('Tab')
  const footer = page.getByRole('button', { name: 'Next page' }).or(
    page.getByRole('textbox', { name: 'Jump to page' }),
  )
  await expect(footer.and(page.locator(':focus'))).toHaveCount(1)

  await firstAction.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(selected).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  const toolbar = page.getByRole('button', { name: 'Sort columns' }).or(
    page.getByRole('textbox', { name: 'Search rows' }),
  )
  await expect(toolbar.and(page.locator(':focus'))).toHaveCount(1)
})

test('refresh preserves loaded selection through failure and retry', async ({ page }) => {
  await page.goto('/data-grid-refresh')
  const table = page.getByRole('table', { name: 'Refresh people' })
  const first = table.getByRole('checkbox', { name: 'Select Person 0001' })

  await first.check()
  await page.getByRole('button', { name: 'Refresh rows' }).click()
  await expect(page.getByRole('button', { name: 'Refreshing rows…' })).toBeDisabled()
  await expect(first).toBeChecked()
  await expect(page.getByText('Could not refresh people')).toBeVisible()
  await expect(first).toBeChecked()

  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(table.getByRole('checkbox', { name: 'Select Updated person' })).toBeChecked()
  await expect(page.getByRole('button', { name: 'Refresh rows' })).toBeEnabled()
})

test('seeded rows stay visible during mount revalidation and retry', async ({ page }) => {
  await page.clock.install()
  await page.goto('/data-grid-refresh?revalidate')
  const table = page.getByRole('table', { name: 'Refresh people' })
  const first = table.getByRole('checkbox', { name: 'Select Person 0001' })
  await expect(first).toBeVisible()
  await expect(table).toHaveAttribute('aria-busy', 'true')
  await page.clock.runFor(600)
  await expect(page.getByRole('alert')).toHaveText('Could not refresh people')
  await expect(first).toBeVisible()

  await page.getByRole('button', { name: 'Retry' }).click()
  await page.clock.runFor(600)
  await expect(table.getByRole('checkbox', { name: 'Select Updated person' })).toBeEnabled()
  await expect(table).toHaveAttribute('aria-busy', 'false')
})

test('refresh and retry remain usable when the grid starts empty', async ({ page }) => {
  await page.goto('/data-grid-refresh')
  await page.getByRole('button', { name: 'Start with no rows' }).click()
  const table = page.getByRole('table', { name: 'Refresh people' })
  await expect(table.getByRole('checkbox', { name: 'Select Person 0001' })).toHaveCount(0)
  await expect(table.getByText('No rows', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Refresh rows' }).click()
  await expect(page.getByText('Could not refresh people')).toBeVisible()
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(table.getByRole('checkbox', { name: 'Select Updated person' })).toBeEnabled()
})

test('server previews all matching rows and respects exclusions from unloaded pages', async ({ page }) => {
  await page.goto('/data-grid-remote')
  const table = page.getByRole('table', { name: 'Remote people' })
  const all = page.getByRole('button', { name: 'Select all matching people' })
  const preview = page.getByRole('button', { name: 'Preview matching selection' })

  await all.click()
  await table.getByRole('checkbox', { name: 'Select Person 0001' }).uncheck()
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(table.getByRole('checkbox', { name: 'Select Person 0011' })).toBeChecked()
  await preview.click()
  await expect(page.getByText('Server preview: 1199 people')).toBeVisible()

  const currentPage = table.getByRole('checkbox', { name: 'Select current page' })
  await currentPage.uncheck()
  await preview.click()
  await expect(page.getByText('Server preview: 1189 people')).toBeVisible()
  await currentPage.check()
  await preview.click()
  await expect(page.getByText('Server preview: 1199 people')).toBeVisible()

  await table.getByRole('button', { name: 'Filter team' }).click()
  await table.getByRole('checkbox', { name: 'Engineering (400)' }).check()
  await expect(preview).toHaveCount(0)
  await all.click()
  await preview.click()
  await expect(page.getByText('Server preview: 400 people')).toBeVisible()

  await page.getByRole('button', { name: 'Use cursor pagination' }).click()
  await expect(table.getByRole('checkbox', { name: 'Select Person 0002' })).toBeChecked()
  await page.getByRole('button', { name: 'Next page' }).click()
  await table.getByRole('checkbox', { name: 'Select Person 0032' }).uncheck()
  await preview.click()
  await expect(page.getByText('Server preview: 399 people')).toBeVisible()
})

test('changing matching selection cancels an outdated server preview', async ({ page }) => {
  let aborted = false
  await page.exposeFunction('recordGridPreviewAbort', () => { aborted = true })
  await page.addInitScript(() => {
    const fetch = window.fetch
    let firstPreview = true
    Reflect.set(window, 'fetch', (...[input, init]: Parameters<typeof fetch>): Promise<Response> => {
      if (firstPreview && String(input).startsWith('/data-grid-people?') && init?.method === 'POST') {
        firstPreview = false
        return new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            Reflect.get(window, 'recordGridPreviewAbort')()
            reject(init.signal?.reason)
          }, { once: true })
        })
      }

      return fetch(input, init)
    })
  })
  await page.goto('/data-grid-remote')
  await page.getByRole('button', { name: 'Select all matching people', exact: true }).click()
  const preview = page.getByRole('button', { name: 'Preview matching selection', exact: true })
  const checking = page.getByText('Checking selection…', { exact: true })
  await preview.click()
  await expect(checking).toBeVisible()

  await page.getByRole('checkbox', { name: 'Select Person 0001', exact: true }).uncheck()
  await expect.poll(() => aborted).toBe(true)
  await expect(checking).toHaveCount(0)
  await preview.click()
  await expect(page.getByText('Server preview: 1199 people', { exact: true })).toBeVisible()
  await expect(page.getByText('Could not preview selection', { exact: true })).toHaveCount(0)
})

test('the server preview distinguishes unavailable IDs from unloaded selections', async ({ page }) => {
  await page.route('**/data-grid-people?*', async (route) => {
    if (route.request().method() === 'GET' && new URL(route.request().url()).searchParams.get('page') === '0') {
      // The initial page represents a previously loaded record that has since been removed on the server.
      await route.fulfill({
        json: {
          rows: [
            { id: 'removed', name: 'Former person', team: 'Design', points: 0 },
            { id: '1', name: 'Person 0001', team: 'Design', points: 1 },
          ],
          rowCount: 1200,
        },
      })
    } else {
      await route.continue()
    }
  })
  await page.goto('/data-grid-remote')
  const availableOffPage = page.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  const unavailable = page.getByRole('checkbox', { name: 'Select Former person', exact: true })
  await availableOffPage.check()
  await unavailable.check()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  const current = page.getByRole('checkbox', { name: 'Select Person 0011', exact: true })
  await current.check()
  const preview = page.getByRole('button', { name: 'Preview selected people', exact: true })
  const combined = page.getByText('Server preview: 2 people, 1 unavailable', { exact: true })
  await preview.click()
  await expect(combined).toBeVisible()
  const clearUnavailable = page.getByRole('button', { name: 'Clear unavailable selection', exact: true })
  await clearUnavailable.press('Enter')
  await expect(preview).toBeFocused()
  await expect(clearUnavailable).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Clear unloaded selection', exact: true })).toBeEnabled()
  await expect(combined).toHaveCount(0)
  await expect(current).toBeChecked()
  await preview.click()
  await expect(page.getByText('Server preview: 2 people', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Previous page', exact: true }).click()
  await expect(availableOffPage).toBeChecked()
  await expect(unavailable).not.toBeChecked()
})

test('the server exports explicit selections across pages and filters', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined })
  })
  await page.goto('/data-grid-remote')
  const first = page.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  const other = page.getByRole('checkbox', { name: 'Select Person 0011', exact: true })
  await first.check()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await other.check()
  await page.getByRole('textbox', { name: 'Search rows', exact: true }).fill('Person 0011')
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 1')
  await expect(other).toBeChecked()
  await expect(first).toHaveCount(0)

  const exportRequest = page.waitForRequest((request) =>
    request.method() === 'POST' &&
    new URL(request.url()).searchParams.get('format') === 'csv',
  )
  await page.getByRole('button', { name: 'Save selected people as CSV', exact: true }).click()
  const request = await exportRequest
  expect(request.postDataJSON()).toEqual({ selectedIds: ['1', '11'] })
  expect(new URL(request.url()).searchParams.has('query')).toBe(false)

  const requested = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download prepared CSV', exact: true }).click()
  const file = await requested
  expect(file.suggestedFilename()).toBe('selected-people.csv')
  const chunks = []
  for await (const chunk of await file.createReadStream()) chunks.push(chunk)
  expect(Buffer.concat(chunks).toString('utf8').trim().split(/\r?\n/)).toEqual([
    'Name,Team', 'Person 0001,Design', 'Person 0011,Engineering',
  ])
})

test('the server exports all matching rows and honors off-page exclusions', async ({ page }) => {
  let saved: { name: string; csv: string } | undefined
  await page.exposeFunction('recordMatchingGridCsv', (name: string, csv: string) => {
    saved = { name, csv }
  })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async ({ suggestedName }: { suggestedName: string }) => ({
        createWritable: async () => {
          const decoder = new TextDecoder()
          let csv = ''
          return {
            write: async (bytes: Uint8Array) => { csv += decoder.decode(bytes, { stream: true }) },
            close: () => Reflect.get(window, 'recordMatchingGridCsv')(suggestedName, csv + decoder.decode()),
            abort: async () => {},
          }
        },
      }),
    })
  })
  await page.goto('/data-grid-remote')
  const table = page.getByRole('table', { name: 'Remote people' })
  const first = table.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  await expect(first).toBeEnabled()
  await page.getByRole('textbox', { name: 'Search rows', exact: true }).fill('Person 00')
  await expect(table).toHaveAttribute('aria-rowcount', '100')
  await table.getByRole('button', { name: 'Filter team', exact: true }).click()
  await table.getByRole('checkbox', { name: 'Design (33)', exact: true }).check()
  await expect(table).toHaveAttribute('aria-rowcount', '34')
  await page.getByRole('button', { name: 'Select all matching people', exact: true }).click()
  await first.uncheck()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(table.getByRole('checkbox', { name: 'Select Person 0031', exact: true })).toBeChecked()

  const request = page.waitForRequest((candidate) =>
    candidate.method() === 'POST' && new URL(candidate.url()).searchParams.get('format') === 'csv')
  await page.getByRole('button', { name: 'Save matching people as CSV', exact: true }).click()
  expect((await request).postDataJSON()).toEqual({ excludedIds: ['1'] })
  await expect(page.getByText('Saved matching people', { exact: true })).toBeVisible()
  expect(saved?.name).toBe('matching-people.csv')
  const lines = saved?.csv.trimEnd().split('\r\n')
  expect(lines).toHaveLength(33)
  expect(lines).not.toContain('Person 0001,Design')
  expect(lines?.slice(0, 2)).toEqual(['Name,Team', 'Person 0004,Design'])
  expect(lines?.at(-1)).toBe('Person 0097,Design')
})

test('cancelling the export picker skips the server request and a server failure is reported', async ({ page }) => {
  let exports = 0
  await page.route('**/data-grid-people?*', async (route) => {
    if (route.request().method() === 'POST' &&
        new URL(route.request().url()).searchParams.get('format') === 'csv') {
      exports++
      await route.fulfill({ status: 503 })
      return
    }
    await route.continue()
  })
  await page.addInitScript(() => {
    let first = true
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async () => {
        if (first) {
          first = false
          throw new DOMException('Dismissed', 'AbortError')
        }
        return {
          createWritable: async () => { throw new Error('No output should open') },
        }
      },
    })
  })
  await page.goto('/data-grid-remote')
  await page.getByRole('button', { name: 'Select all matching people', exact: true }).click()
  const save = page.getByRole('button', { name: 'Save matching people as CSV', exact: true })
  await save.click()
  await expect(page.getByText('Save cancelled', { exact: true })).toBeVisible()
  expect(exports).toBe(0)

  await save.click()
  await expect(page.getByText('Could not save matching people', { exact: true })).toBeVisible()
  await expect(save).toBeEnabled()
  expect(exports).toBe(1)
})

test('matching CSV falls back to a bounded browser download without a save picker', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined })
  })
  let sendOversizedCsv = true
  await page.route('**/data-grid-people?*', async (route) => {
    if (sendOversizedCsv && route.request().method() === 'POST' &&
        new URL(route.request().url()).searchParams.get('format') === 'csv') {
      sendOversizedCsv = false
      await route.fulfill({ contentType: 'text/csv', body: 'x'.repeat(1024 * 1024 + 1) })
      return
    }
    await route.continue()
  })
  await page.goto('/data-grid-remote')
  const table = page.getByRole('table', { name: 'Remote people', exact: true })
  await expect(table.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeEnabled()
  await page.getByRole('textbox', { name: 'Search rows', exact: true }).fill('Person 00')
  await expect(table).toHaveAttribute('aria-rowcount', '100')
  await page.getByRole('button', { name: 'Select all matching people', exact: true }).click()
  await table.getByRole('checkbox', { name: 'Select Person 0001', exact: true }).uncheck()
  const save = page.getByRole('button', { name: 'Save matching people as CSV', exact: true })
  const downloadButton = page.getByRole('button', { name: 'Download prepared CSV', exact: true })

  await save.click()
  await expect(page.getByText('Could not save matching people', { exact: true })).toBeVisible()
  await expect(downloadButton).toHaveCount(0)

  await save.click()
  await expect(downloadButton).toBeVisible()
  const requested = page.waitForEvent('download')
  await downloadButton.click()
  const file = await requested
  expect(file.suggestedFilename()).toBe('matching-people.csv')
  const chunks = []
  for await (const chunk of await file.createReadStream()) chunks.push(chunk)
  const lines = Buffer.concat(chunks).toString('utf8').trim().split(/\r?\n/)
  expect(lines).toHaveLength(99)
  expect(lines[0]).toBe('Name,Team')
  expect(lines[1]).toMatch(/^Person 0002,/)
  expect(lines).not.toContain('Person 0001,Design')
  await expect(page.getByText('Check your browser downloads', { exact: true })).toBeVisible()
})

test('canceling a streaming export discards partial output and allows a new save', async ({ page }) => {
  const events: string[] = []
  await page.exposeFunction('recordGridExportEvent', (event: string) => { events.push(event) })
  await page.addInitScript(() => {
    const record = (event: string) => Reflect.get(window, 'recordGridExportEvent')(event)
    const fetch = window.fetch
    let firstExport = true
    Reflect.set(window, 'fetch', (...[input, init]: Parameters<typeof fetch>): Promise<Response> => {
      if (firstExport && String(input).includes('format=csv') && init?.method === 'POST') {
        firstExport = false
        const stream = new ReadableStream<Uint8Array>({
          start(output) {
            output.enqueue(new TextEncoder().encode('Name,Team\r\n'))
            init.signal?.addEventListener('abort', () => {
              record('request aborted')
              output.error(init.signal?.reason)
            }, { once: true })
          },
        })
        return Promise.resolve(new Response(stream))
      }

      return fetch(input, init)
    })
    Object.defineProperty(window, 'showSaveFilePicker', {
      value: async () => ({
        createWritable: async () => ({
          write: () => record('wrote bytes'),
          close: () => record('committed'),
          abort: () => record('discarded'),
        }),
      }),
    })
  })
  await page.goto('/data-grid-remote')
  const selectMatching = page.getByRole('button', { name: 'Select all matching people', exact: true })
  const save = page.getByRole('button', { name: 'Save matching people as CSV', exact: true })
  const cancel = page.getByRole('button', { name: 'Cancel CSV export', exact: true })
  await selectMatching.click()
  await save.click()
  await expect.poll(() => events).toContain('wrote bytes')
  await page.getByRole('button', { name: 'Clear selection', exact: true }).click()
  await expect(save).toHaveCount(0)
  await cancel.click()
  await expect(page.getByText('Save cancelled', { exact: true })).toBeVisible()
  await expect(cancel).toHaveCount(0)
  expect(events).toEqual(['wrote bytes', 'request aborted', 'discarded'])

  await selectMatching.click()
  await save.click()
  await expect(page.getByText('Saved matching people', { exact: true })).toBeVisible()
  expect(events.at(-1)).toBe('committed')
})

test('headless recovery finds a visible column when the row and column both disappear', async ({ page }) => {
  await page.goto('/data-grid-headless?compact-on-remove')
  const grid = page.getByRole('grid', { name: 'Custom people', exact: true })
  const first = grid.getByTestId('custom-cell-1-name')
  const lastTeam = grid.getByTestId('custom-cell-120-team')
  await expect(lastTeam).toHaveCount(0)
  await grid.press('Enter')
  await expect(first).toBeFocused()
  await page.keyboard.press('F2')
  const remove = grid.getByRole('button', { name: 'Remove Person 0001', exact: true })
  await expect(remove).toBeFocused()
  await remove.press('Enter')
  await expect(grid.getByRole('columnheader', { name: 'Name', exact: true })).toHaveCount(0)
  await expect(lastTeam).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(grid.getByTestId('custom-cell-119-team')).toBeFocused()
})

test('custom grid markup reuses keyboard focus and virtual row reveal', async ({ page }) => {
  await page.goto('/data-grid-headless')
  const grid = page.getByRole('grid', { name: 'Custom people' })
  const first = grid.getByTestId('custom-cell-1-name')
  const lastName = grid.getByTestId('custom-cell-120-name')
  const lastTeam = grid.getByTestId('custom-cell-120-team')
  const inspect = grid.getByRole('button', { name: 'Inspect Person 0120' })
  const focusId = page.getByRole('textbox', { name: 'Person row ID' })

  await expect(lastName).toHaveCount(0)
  await grid.press('Enter')
  await expect(first).toBeFocused()
  await page.keyboard.press('Control+End')
  await expect(lastTeam).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(lastName).toBeFocused()
  await page.keyboard.press('F2')
  await expect(inspect).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(lastName).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(inspect).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(focusId).toBeFocused()
  await focusId.press('Enter')
  await expect(first).toBeFocused()
})

for (const mode of ['default', 'custom']) {
  test(`Escape closes the ${mode} sort panel and keeps the active sort`, async ({ page }) => {
    await page.goto(`/data-grid?${mode}-sort-panel`)
    const trigger = page.getByRole('button', { name: 'Sort columns', exact: true })
    const panel = page.getByRole('group', { name: 'Sort columns', exact: true })
    const sort = panel.getByRole('button', { name: 'Sort Name descending' })
    await trigger.press('Enter')
    await expect(panel).toHaveCount(1)
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(await trigger.getAttribute('aria-controls')).toBe(await panel.getAttribute('id'))
    await sort.press('Enter')
    await expect(sort).toHaveAttribute('aria-pressed', 'true')
    await sort.press('Escape')

    await expect(panel).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await trigger.press('Enter')
    await expect(sort).toHaveAttribute('aria-pressed', 'true')
    if (mode === 'custom') {
      await panel.getByRole('button', { name: 'Close sort panel' }).click()
      await expect(panel).toHaveCount(0)
      await expect(trigger).toBeFocused()
    }
  })
}

test('header sorting follows the application multi-sort event policy', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await grid.getByRole('button', { name: 'Name', exact: true }).click()
  await grid.getByRole('button', { name: 'Team', exact: true }).click({ modifiers: ['Alt'] })

  await expect(grid.getByRole('button', { name: 'Name (ascending) (priority 1)' })).toHaveCount(1)
  await expect(grid.getByRole('button', { name: 'Team (ascending) (priority 2)' })).toHaveCount(1)
})

test('a custom header reuses sort event handling and accessible sort labels', async ({ page }) => {
  await page.goto('/data-grid?custom-header')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await grid.getByRole('button', { name: 'Name', exact: true }).click()
  await grid.getByRole('button', { name: 'Sort by Team', exact: true }).click({ modifiers: ['Alt'] })

  const team = grid.getByRole('button', { name: 'Sort by Team (ascending) (priority 2)', exact: true })
  await expect(team).toBeVisible()
  await expect(grid.getByRole('columnheader', { name: 'Name (ascending) (priority 1)' }))
    .toHaveAttribute('aria-sort', 'ascending')

  await team.focus()
  await team.press('Enter')
  await expect(grid.getByRole('button', { name: 'Sort by Team (descending)', exact: true })).toBeFocused()
  await expect(grid.getByRole('columnheader', { name: 'Sort by Team (descending)' }))
    .toHaveAttribute('aria-sort', 'descending')
})

test('a saved query survives reload and restores search, filters, sort, and page together', async ({ page }) => {
  await page.goto('/data-grid?saved-query')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  const minimum = grid.getByRole('textbox', { name: 'Minimum points', exact: true })
  const pageStatus = page.getByTestId('data-grid-page')
  await page.getByRole('button', { name: 'Paginate rows', exact: true }).click()
  await search.fill('Person 00')
  await minimum.fill('20')
  await grid.getByRole('button', { name: 'Name', exact: true }).click()
  await grid.getByRole('button', { name: 'Name (ascending)', exact: true }).click()
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(pageStatus).toHaveText('Page 2')
  const savedCell = grid.getByRole('gridcell', { name: 'Person 0071', exact: true })
  await savedCell.focus()
  await expect(savedCell).toBeFocused()
  await page.getByRole('button', { name: 'Save query', exact: true }).press('Enter')

  await expect(page.getByText('Saved query', { exact: true })).toBeVisible()
  await page.reload()
  await expect(search).toHaveValue('')
  await page.getByRole('button', { name: 'Restore query', exact: true }).click()

  await expect(search).toHaveValue('Person 00')
  await expect(minimum).toHaveValue('20')
  await expect(grid.getByRole('button', { name: 'Name (descending)', exact: true })).toBeVisible()
  await expect(pageStatus).toHaveText('Page 2')
  await expect(savedCell).toBeFocused()

  await page.getByRole('button', { name: 'Forget saved query', exact: true }).click()
  await expect(search).toHaveValue('Person 00')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Restore query', exact: true })).toBeDisabled()
})

test('restoring a saved query starts on page one when filtering has been disabled', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('One.Storage.sandbox.people-query', JSON.stringify({
      version: 1,
      query: {
        sorting: [],
        columnFilters: [{ id: 'name', value: 'Old name' }],
        globalFilter: 'Old name',
        pagination: { pageIndex: 2, pageSize: 25 },
      },
    }))
  })
  await page.goto('/data-grid?saved-query&disable-filters')
  await page.getByRole('button', { name: 'Restore query', exact: true }).press('Enter')
  await expect(page.getByText('Restored saved query', { exact: true })).toBeVisible()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 1')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await expect(grid.getByRole('gridcell', { name: 'Person 0001', exact: true })).toBeVisible()
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
})

test('disabling search cancels the pending draft and prevents the focus shortcut', async ({ page }) => {
  await page.clock.install()
  await page.goto('/data-grid?saved-query&debounced-search&search-shortcut')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  const toggle = page.getByRole('button', { name: 'Disable filtering', exact: true })
  const save = page.getByRole('button', { name: 'Save query', exact: true })
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000)
  await search.fill('Person 1200')
  await expect(save).toBeDisabled()

  await toggle.press('Enter')
  await expect(search).toBeDisabled()
  await expect(search).toHaveValue('')
  await expect(save).toBeEnabled()
  await grid.press('/')
  await expect(grid).toBeFocused()
  await page.clock.runFor(250)
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
  await toggle.press('Enter')
  await grid.press('/')
  await expect(search).toBeFocused()
})

test('restoring the same applied search discards an unapplied draft', async ({ page }) => {
  await page.clock.install()
  await page.goto('/data-grid?saved-query&debounced-search')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  const save = page.getByRole('button', { name: 'Save query', exact: true })
  const restore = page.getByRole('button', { name: 'Restore query', exact: true })
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
  await save.press('Enter')
  await expect(restore).toBeEnabled()
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000)

  await search.fill('Person 1200')
  await expect(save).toBeDisabled()
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')
  await restore.press('Enter')
  await expect(search).toHaveValue('')
  await expect(save).toBeEnabled()
  await page.clock.runFor(250)
  await expect(grid).toHaveAttribute('aria-rowcount', '1201')

  await search.fill('Person 0001')
  await page.clock.runFor(250)
  await expect(grid).toHaveAttribute('aria-rowcount', '2')
  await expect(grid.getByRole('gridcell', { name: 'Person 0001', exact: true })).toBeVisible()
})

test('a saved query restores the grouping columns after reload', async ({ page }) => {
  await page.goto('/data-grid?saved-query')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const row = grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })
  const design = grid.getByRole('button', { name: /Expand Design/ })
  await expect(row).toBeVisible()
  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  await page.getByRole('button', { name: 'Group team', exact: true }).click()
  await expect(design).toBeVisible()
  await page.getByRole('button', { name: 'Save query', exact: true }).click()
  await expect(page.getByText('Saved query', { exact: true })).toBeVisible()

  await page.reload()
  await expect(row).toBeVisible()
  await page.getByRole('button', { name: 'Restore query', exact: true }).click()
  await expect(design).toBeVisible()
  await expect(row).toHaveCount(0)
  await design.click()
  await expect(row).toBeVisible()
})

test('a saved query restores grouping after a column ID is renamed', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('One.Storage.sandbox.people-query', JSON.stringify({
      version: 1,
      query: {
        sorting: [],
        columnFilters: [],
        grouping: ['department'],
        pagination: { pageIndex: 0, pageSize: Number.MAX_SAFE_INTEGER },
      },
    }))
  })
  await page.goto('/data-grid?saved-query')
  await page.getByRole('button', { name: 'Restore query', exact: true }).click()
  await expect(page.getByText('Restored saved query', { exact: true })).toBeVisible()
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await expect(grid.getByRole('button', { name: /Expand Design/ })).toBeVisible()
})

test('restoring a legacy filter migrates its value and opens the first matching page', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('One.Storage.sandbox.people-query', JSON.stringify({
      version: 1,
      query: {
        sorting: [],
        columnFilters: [{ id: 'department', value: 'Creative' }],
        pagination: { pageIndex: 4, pageSize: 10 },
      },
    }))
  })
  await page.goto('/data-grid?saved-query')
  await page.getByRole('button', { name: 'Restore query', exact: true }).click()
  await expect(page.getByText('Restored saved query', { exact: true })).toBeVisible()
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 1')
  await expect(grid).toHaveAttribute('aria-rowcount', '401')
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0001', exact: true })).toBeVisible()
  await expect(grid.getByRole('checkbox', { name: 'Select Person 0002', exact: true })).toHaveCount(0)
})

test('a malformed saved query leaves active results usable and can be overwritten', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('One.Storage.sandbox.people-query', '{broken')
  })
  await page.goto('/data-grid?saved-query')
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  await search.fill('Person 0001')
  const restore = page.getByRole('button', { name: 'Restore query', exact: true })
  await restore.click()
  await expect(page.getByText('Could not restore saved query', { exact: true })).toBeVisible()
  await expect(search).toHaveValue('Person 0001')
  await page.getByRole('button', { name: 'Save query', exact: true }).click()
  await expect(page.getByText('Saved query', { exact: true })).toBeVisible()
  await search.fill('Person 0002')
  await restore.click()
  await expect(search).toHaveValue('Person 0001')
})

test('restoring a saved query leaves focus alone when the saved cell is gone', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('One.Storage.sandbox.people-query', JSON.stringify({
      version: 1,
      query: {
        sorting: [], columnFilters: [], globalFilter: 'Person 1200',
        pagination: { pageIndex: 0, pageSize: 25 },
      },
      cell: { rowId: 'removed-row', columnId: 'name' },
    }))
  })
  await page.goto('/data-grid?saved-query')
  const restore = page.getByRole('button', { name: 'Restore query', exact: true })
  await restore.press('Enter')
  await expect(page.getByRole('gridcell', { name: 'Person 1200', exact: true })).toBeVisible()
  await expect(restore).toBeFocused()
})

test('active column filter controls clear one filter and retain the others', async ({ page }) => {
  await page.goto('/data-grid?active-filters')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  const active = page.getByRole('group', { name: 'Active column filters', exact: true })
  await page.getByRole('button', { name: 'Paginate rows', exact: true }).click()
  await search.fill('Person 0')
  await grid.getByRole('textbox', { name: 'Minimum points', exact: true }).fill('20')
  await grid.getByRole('button', { name: 'Filter team', exact: true }).click()
  await grid.getByRole('checkbox', { name: /^Design \(/ }).check()
  const clearTeam = active.getByRole('button', { name: 'Clear Team filter', exact: true })
  const clearPoints = active.getByRole('button', { name: 'Clear Points filter', exact: true })
  await expect(clearTeam).toHaveAccessibleDescription('Design')
  await expect(clearPoints).toHaveAccessibleDescription('At least 20')
  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  await page.getByRole('button', { name: 'Hide points', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Clear Points filter', exact: true })).toHaveCount(1)
  await expect(clearPoints).toHaveAccessibleDescription('At least 20')
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await clearPoints.press('Enter')
  await expect(grid).toBeFocused()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 1')
  await expect(search).toHaveValue('Person 0')
  await expect(clearTeam).toBeVisible()
  await expect(clearPoints).toHaveCount(0)
  await expect(grid.getByRole('gridcell', { name: 'Person 0001', exact: true })).toBeVisible()
  await expect(grid.getByRole('gridcell', { name: 'Person 0002', exact: true })).toHaveCount(0)
})

test('a hidden column filter can be cleared independently from its status notice', async ({ page }) => {
  await page.goto('/data-grid?accessible')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const search = page.getByRole('textbox', { name: 'Search rows', exact: true })
  await page.getByRole('button', { name: 'Paginate rows', exact: true }).click()
  await search.fill('Person 00')
  await grid.getByRole('textbox', { name: 'Minimum points', exact: true }).fill('20')
  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  await page.getByRole('button', { name: 'Hide points', exact: true }).click()

  await expect(grid.getByRole('gridcell', { name: 'Person 0020', exact: true })).toBeVisible()
  await expect(grid.getByRole('gridcell', { name: 'Person 0001', exact: true })).toHaveCount(0)
  await expect(grid).toHaveAccessibleDescription(/Filtering by hidden columns: Points/)
  await page.getByRole('button', { name: 'Next page', exact: true }).click()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 2')

  const clear = page.getByRole('button', { name: 'Clear Points filter', exact: true })
  await clear.press('Enter')
  await expect(clear).toHaveCount(0)
  await expect(grid).toBeFocused()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 1')
  await expect(grid.getByRole('gridcell', { name: 'Person 0001', exact: true })).toBeVisible()
  await expect(search).toHaveValue('Person 00')
})

test('a hidden primary sort describes the grid without promoting a visible secondary sort', async ({ page }) => {
  await page.goto('/data-grid?accessible')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await grid.getByRole('button', { name: 'Team', exact: true }).click()
  await grid.getByRole('button', { name: 'Name', exact: true }).click({ modifiers: ['Alt'] })
  await page.getByRole('button', { name: 'Column settings', exact: true }).click()
  const settings = page.getByRole('region', { name: 'People column settings' })
  await settings.getByRole('button', { name: 'Hide team', exact: true }).click()

  const notice = 'Sorting by hidden columns: Team (ascending) (priority 1)'
  const header = (name: string) => grid.getByRole('columnheader').filter({
    has: page.getByRole('button', { name, exact: true }),
  })
  await expect(page.getByText(notice, { exact: true })).toHaveAttribute('role', 'status')
  await expect(grid).toHaveAccessibleDescription(
    `Press Enter to enter the grid, then use arrow keys to move between cells. ${notice}`,
  )
  await expect(header('Name (ascending) (priority 2)')).not.toHaveAttribute('aria-sort', /./)

  await settings.getByRole('button', { name: 'Show team', exact: true }).click()
  await expect(page.getByText(notice, { exact: true })).toHaveCount(0)
  await expect(header('Team (ascending) (priority 1)')).toHaveAttribute('aria-sort', 'ascending')
  await expect(grid).toHaveAccessibleDescription('Press Enter to enter the grid, then use arrow keys to move between cells.')
})

test('changing sort priority updates the reordered header semantics', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  await page.getByRole('button', { name: 'Sort columns' }).click()
  await page.getByRole('button', { name: 'Sort Team ascending' }).click()
  await page.getByRole('button', { name: 'Sort Name descending' }).click()

  const header = (name: string) =>
    grid.getByRole('columnheader').filter({ has: page.getByRole('button', { name, exact: true }) })

  await expect(header('Team (ascending) (priority 1)')).toHaveAttribute('aria-sort', 'ascending')
  await expect(header('Name (descending) (priority 2)')).not.toHaveAttribute('aria-sort', /./)

  const move = page.getByRole('button', { name: 'Move Name sort earlier' })
  await move.focus()
  await move.press('Enter')
  await expect(move).toBeDisabled()
  await expect(move).toBeFocused()
  await expect(header('Name (descending) (priority 1)')).toHaveAttribute('aria-sort', 'descending')
  await expect(header('Team (ascending) (priority 2)')).not.toHaveAttribute('aria-sort', /./)
  await grid.press('Enter')
  const first = grid.getByRole('row').filter({ has: page.getByRole('gridcell', { name: 'Person 1200', exact: true }) })
  await expect(first).toHaveAttribute('aria-rowindex', '2')
})

test('local sorting and filtering return the virtual body to the first result', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const jump = page.getByRole('button', { name: 'Jump to Person 1200' })
  const last = grid.getByRole('gridcell', { name: 'Person 1200', exact: true })

  const first = grid.getByRole('gridcell', { name: 'Person 0001', exact: true })
  await jump.click()
  await expect(last).toHaveCount(1)
  await expect(first).toHaveCount(0)
  await grid.getByRole('button', { name: 'Name', exact: true }).click()
  await expect(first).toHaveCount(1)

  await jump.click()
  await expect(last).toHaveCount(1)
  await page.getByRole('textbox', { name: 'Search rows' }).fill('Person 1')
  await expect(grid.getByRole('gridcell', { name: 'Person 1000', exact: true })).toHaveCount(1)
})

test('an app locates a row on another page and focuses its cell', async ({ page }) => {
  await page.goto('/data-grid?locate-row')
  await page.getByRole('button', { name: 'Paginate rows', exact: true }).click()
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const destination = grid.getByRole('gridcell', { name: 'Person 0042', exact: true })
  const jump = page.getByRole('button', { name: 'Go to Person 0042', exact: true })

  await expect(destination).toHaveCount(0)
  await jump.click()
  await expect(page.getByTestId('data-grid-page')).toHaveText('Page 2')
  await expect(destination).toBeFocused()

  await page.getByRole('textbox', { name: 'Search rows', exact: true }).fill('Person 0001')
  await expect(jump).toBeDisabled()
})

test('query scroll waits through a failed request and resets on recovery', async ({ page }) => {
  await page.goto('/data-grid')
  const grid = page.getByRole('grid', { name: 'People', exact: true })
  const first = grid.getByRole('gridcell', { name: 'Person 0001', exact: true })
  const last = grid.getByRole('gridcell', { name: 'Person 1200', exact: true })
  await page.getByRole('button', { name: 'Jump to Person 1200' }).click()
  await expect(last).toHaveCount(1)
  await expect(first).toHaveCount(0)

  await page.getByRole('button', { name: 'Preview loading' }).click()
  await grid.getByRole('button', { name: 'Name', exact: true }).click()
  await expect(grid.getByRole('button', { name: 'Name (ascending)', exact: true })).toHaveCount(1)
  await expect(grid).toHaveAttribute('aria-busy', 'true')
  await expect(last).toHaveCount(1)
  await expect(first).toHaveCount(0)

  await page.getByRole('button', { name: 'Preview request failure' }).click()
  await expect(page.getByRole('alert')).toHaveText('Could not refresh people')
  await expect(last).toHaveCount(1)
  await expect(first).toHaveCount(0)

  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(first).toHaveCount(1)
  await expect(last).toHaveCount(0)
})
