import { expect, open, test } from 'one/test'

const path = '/devtools-host'

test(
  'the connection screen retries copying and updates guidance as the relay starts and stops',
  async () => {
    const app = await open({ path: path + '?inputs=clipboard', width: 380, height: 620 })
    const button = (name: string) => app.getByRole('button', { name })
    const copy = button('Copy sandbox command')
    const denied = app.getByText('Could not copy command')
    const waiting = app.getByText('Open or reload the paired app to connect.')

    await button('Viewer').tap()
    await expect(app.getByText('bun run sandbox')).toExist()
    await copy.tap()
    await expect(denied).toExist()
    await copy.tap()
    await expect(app.getByText('Copied')).toExist()
    await expect(denied).toHaveCount(0)
    await expect(app.getByTestId('panel-metrics')).toHaveText('bun run sandbox')
    await button('Start relay').tap()
    await expect(waiting).toExist()
    await expect(copy).toHaveCount(0)
    await button('Stop relay').tap()
    await expect(waiting).toHaveCount(0)
    await expect(copy).toExist()
    await expect(app.getByText('Copied')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'live viewer opens a single session and resumes after it disconnects',
  async () => {
    const app = await open({ path })
    const button = (name: string) => app.getByRole('button', { name })
    const title = app.getByTestId('viewer-title')

    await button('Viewer').tap()
    await expect(app.getByText('Connect an app')).toExist()
    await button('Connect one').tap()
    await app.clock.advance(250)
    await expect(title).toHaveText('DevTools — StudioMobileApplicationDevelopment')
    await app.getByRole('tab', { name: 'Logs' }).tap()
    await expect(app.getByText('First log')).toExist()
    await app.getByRole('textbox', { name: 'Find in logs' }).fill('old filter')
    await expect(button('Clear filter')).toExist()
    await button('Disconnect all').tap()
    await app.clock.settle()
    await expect(app.getByText('App disconnected')).toExist()
    await expect(title).toHaveText('DevTools')
    await button('Connect one').tap()
    await app.getByText('First log').tap()
    await expect(button('Copy 1 row')).toExist()
    await expect(button('Clear filter')).toHaveCount(0)
  },
  { targets: ['headless', 'web'] },
)

test(
  'live viewer distinguishes identical app names and switches logs from the menu and Sessions',
  async () => {
    const app = await open({ path, width: 328, height: 520 })
    const button = (name: string) => app.getByRole('button', { name })
    const tab = (name: string) => app.getByRole('tab', { name }).tap()

    await button('Viewer').tap()
    await button('Connect both').tap()
    await expect(app.getByText('Choose an app session')).toExist()
    await expect(app.getByText('StudioMobileApplicationDevelopment')).toHaveCount(1)
    await app.getByText('111111').tap()
    await tab('Logs')
    await expect(app.getByText('First log')).toExist()
    await expect(app.getByText('Second log')).toHaveCount(0)
    await tab('Sessions')
    await expect(app.getByTestId('active-session-id')).toHaveText('111111')

    const second = button('StudioMobileApplicationDevelopment · Web · 222222')

    await expect(second).toHaveText('Web · 222222')
    await second.tap()
    await tab('Logs')
    await expect(app.getByText('Second log')).toExist()
    await expect(app.getByText('First log')).toHaveCount(0)
    await app.getByRole('textbox', { name: 'Find in logs' }).fill('Second')
    await expect(button('Clear filter')).toExist()
    await button('App session').tap()
    await expect(app.getByTestId('active-session-id')).toHaveText('222222')

    const first = app.getByRole('menuitem', {
      name: 'StudioMobileApplicationDevelopment · Web · 111111',
    })

    await expect(first).toHaveText('Web · 111111')
    await first.tap()

    await expect(app.getByText('First log')).toExist()
    await app.getByText('First log').tap()
    await expect(button('Copy 1 row')).toExist()
    await expect(button('Clear filter')).toHaveCount(0)
    await expect(app.getByText('Second log')).toHaveCount(0)
  },
  { targets: ['headless', 'web'] },
)

test(
  'live viewer waits for a choice when another session arrives and never redirects an action',
  async () => {
    const app = await open({ path })
    const button = (name: string) => app.getByRole('button', { name })
    const actions = app.getByRole('tab', { name: 'Actions' })
    const request = app.getByTestId('request')

    await button('Viewer').tap()
    await button('Connect one').tap()
    await button('Connect both').tap()
    await app.clock.advance(300)
    await expect(app.getByText('Choose an app session')).toExist()
    await app.getByText('222222').tap()
    await actions.tap()
    await button('Run Refresh').tap()
    await app.clock.settle()
    await expect(request).toHaveText('222222-bbbb refresh')
    await button('Connect one').tap()
    await app.clock.advance(300)
    await expect(actions).toHaveCount(0)
    await expect(app.getByText('Choose an app session')).toExist()
    await app.getByText('Web').tap()
    await actions.tap()
    await button('Run Refresh').tap()
    await app.clock.settle()
    await expect(request).toHaveText('111111-aaaa refresh')
  },
  { targets: ['headless', 'web'] },
)

test(
  'session menu keeps the highlighted app when discovery reorders the list',
  async () => {
    const app = await open({ path: path + '?inputs=session', width: 560, height: 740 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await tap('Viewer')
    await tap('Connect both')
    await app.getByText('111111').tap()
    await tap('Reorder before Enter')
    await app.clock.advance(100)
    await expect(app.getByTestId('panel-metrics')).toHaveText(
      'StudioMobileApplicationDevelopment · Web · 222222',
    )

    await expect(app.getByTestId('active-session-id')).toHaveText('222222')
    await app.getByRole('tab', { name: 'Actions' }).tap()
    await tap('Run Refresh')
    await expect(app.getByTestId('request')).toHaveText('222222-bbbb refresh')
  },
  { targets: ['web'] },
)

test(
  'session menu matches the visible platform when typing with a shared project',
  async () => {
    const app = await open({ path: path + '?inputs=session', width: 328, height: 850 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Viewer').tap()
    await button('Connect both').tap()
    await app.getByText('111111').tap()
    expect((await app.getByTestId('active-session-name').text()).replace(/\s+/g, ' ')).toBe(
      'StudioMobileApplicationDevelopment · Web',
    )

    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Session visible')
    await button('ArrowDown, W, Enter').tap()
    await expect(app.getByTestId('active-session-id')).toHaveText('222222')
  },
  { targets: ['web'] },
)

test(
  'Sessions keeps focus on the selected row or the header menu that switched apps',
  async () => {
    const app = await open({ path: path + '?inputs', width: 560, height: 740 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const name = 'StudioMobileApplicationDevelopment · Web · '

    await tap('Viewer')
    await tap('Connect both')
    await tap(name + '111111')
    await app.getByRole('tab', { name: 'Sessions' }).tap()
    await tap(name + '222222')
    await tap('Read focus')
    await expect(app.getByTestId('focus')).toHaveText(name + '222222')
    await tap('App session')
    await app.getByRole('menuitem', { name: name + '111111' }).tap()
    await tap('Read focus')
    await expect(app.getByTestId('focus')).toHaveText('App session')
    await tap('Cmd+f')
    await expect(app.getByTestId('focus')).toHaveText('App session')
    await app.getByRole('tab', { name: 'Logs' }).tap()
    await tap('App session')
    await app.getByRole('menuitem', { name: name + '222222' }).tap()
    await tap('Cmd+f')
    await expect(app.getByTestId('focus')).toHaveText('Find in logs')
  },
  { targets: ['web'] },
)
