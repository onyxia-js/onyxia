import { expect, open, test } from 'one/test'

const path = '/devtools-host'

test(
  'empty component window can be pinned and unpinned',
  async () => {
    const app = await open({ path: path + '?inputs=pin', width: 1160, height: 740 })

    await app.getByText('Empty previews').tap()
    await expect(app.getByText('Add a .preview.tsx file to get started.')).toExist()

    await expect(app.getByText('No matching previews')).toHaveCount(0)
    await expect(app.getByRole('textbox', { name: 'Search' })).toHaveCount(0)

    const pin = app.getByRole('button', { name: 'Keep on top' })

    await pin.tap()
    await expect(app.getByTestId('window-level')).toHaveText('floating')
    await pin.tap()
    await expect(app.getByTestId('window-level')).toHaveText('normal')
  },
  { targets: ['headless'] },
)

test(
  'preview recovers from a missing example and requests the selected source',
  async () => {
    const app = await open({
      path,
      width: 1160,
      height: 740,
      fetch: {
        'https://preview.invalid/?source=components%2FWorking.preview.tsx': { status: 204 },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await app.clock.settle()
    await expect(app.getByRole('alert')).toHaveText('Missing export “Removed”')
    await button('Open source').tap()
    await app.clock.settle()
    await expect(app.getByText('Cannot open source')).toExist()
    await button('Working').tap()
    await app.clock.settle()
    await expect(app.getByText('Cannot open source')).toHaveCount(0)
    await expect(app.getByRole('alert')).toHaveCount(0)
    await button('Open source').tap()
    await app.clock.settle()
    await expect(app.getByText('Cannot open source')).toHaveCount(0)
  },
  { targets: ['headless'] },
)

test(
  'replacing a preview catalog clears a stale error or canvas for the same example ID',
  async () => {
    const app = await open({ path: path + '?inputs=catalog', width: 1000, height: 720 })
    const button = (name: string) => app.getByRole('button', { name })
    const failure = app.getByRole('alert')
    const size = app.getByRole('combobox', { name: 'size' })

    await button('Examples').tap()
    await expect(failure).toHaveText('Missing export “Removed”')
    await button('Refresh exports').tap()
    await expect(app.getByText('Size small')).toExist()
    await expect(failure).toHaveCount(0)
    await size.tap()
    await app.getByRole('option', { name: 'large' }).tap()
    await expect(app.getByText('Size large')).toExist()
    await button('Reset exports').tap()
    await expect(failure).toHaveText('Missing export “Removed”')
    await expect(app.getByText('Size large')).toHaveCount(0)
    await expect(size).toHaveCount(0)
    await expect(app.getByTestId('preview-heading-props')).toHaveCount(0)
    await button('Refresh exports').tap()
    await expect(app.getByText('Size large')).toExist()
    await expect(failure).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'updated preview options keep valid edits and discard unsupported values',
  async () => {
    const app = await open({ path: path + '?inputs=catalog', width: 1000, height: 720 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await button('Working').tap()
    await app.getByRole('combobox', { name: 'size' }).tap()
    await app.getByRole('option', { name: 'large' }).tap()
    await expect(app.getByText('Size large')).toExist()
    await button('Limit sizes').tap()
    await expect(app.getByText('Limited size small')).toExist()
    await button('Reset exports').tap()
    await expect(app.getByText('Size medium')).toExist()
    await app.getByRole('combobox', { name: 'size' }).tap()
    await app.getByRole('option', { name: 'small' }).tap()
    await button('Limit sizes').tap()
    await expect(app.getByText('Limited size small')).toExist()
    await button('Reset exports').tap()
    await expect(app.getByText('Size small')).toExist()
  },
  { targets: ['web'] },
)

test(
  'two short preview options distinguish numeric and text values with the same label',
  async () => {
    const app = await open({ path, width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await button('Compact').tap()
    await expect(app.getByText('number 2')).toExist()
    await app.getByRole('combobox', { name: 'scale' }).tap()
    await expect(app.getByRole('option', { name: '2' })).toExist()
    await app.getByRole('option', { name: '"2"' }).tap()
    await expect(app.getByText('string 2')).toExist()
    await button('Revert scale').tap()
    await expect(app.getByText('number 2')).toExist()
  },
  { targets: ['web'] },
)

test(
  'a preview with more than two choices edits and reverts the chosen option',
  async () => {
    const app = await open({ path, width: 1160, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await button('Working').tap()
    await app.clock.settle()
    await app.getByRole('combobox', { name: 'size' }).tap()
    await expect(app.getByRole('option', { name: 'medium' })).toExist()
    await app.getByRole('option', { name: 'large' }).tap()
    await expect(app.getByRole('option', { name: 'large' })).toHaveCount(0)
    await expect(app.getByText('Size large')).toExist()
    await button('Revert size').tap()
    await expect(app.getByText('Size medium')).toExist()
  },
  { targets: ['web'] },
)

test(
  'resetting a failed comparison retries only that example and keeps the other edits',
  async () => {
    const app = await open({ path, width: 1160, height: 740 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await tap('Examples')
    await app.clock.settle()
    await expect(app.getByRole('alert')).toHaveText('Missing export “Removed”')
    await tap('Samples · Compare')
    await tap('Inspect Working')
    await app.getByRole('combobox', { name: 'size' }).tap()
    await app.getByRole('option', { name: 'large' }).tap()
    await expect(app.getByText('Size large')).toExist()
    await tap('Inspect Removed')
    await tap('Reset Removed')
    await app.clock.settle()
    await expect(app.getByRole('alert')).toHaveCount(0)
    await expect(app.getByText('Size small')).toExist()
    await expect(app.getByText('Size large')).toExist()
  },
  { targets: ['web'] },
)

test(
  'preview size fields allow temporary blanks and restore the last valid width on blur, Enter or Escape',
  async () => {
    const app = await open({ path: path + '?inputs=ime', width: 1160, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })
    const width = app.getByRole('spinbutton', { name: 'Width' })
    const read = async (value: string) => {
      await button('Read width').tap()
      await expect(app.getByTestId('panel-metrics')).toHaveText(
        'Width ' + value + ' · 24px · textfield',
      )
    }

    await button('Examples').tap()
    await button('Working').tap()
    await app.clock.settle()
    await width.tap()
    await width.fill('')
    await read('empty')
    await expect(app.getByRole('group', { name: 'Working, 480 by 320, light' })).toExist()
    await width.fill('345')
    await width.fill('0')
    await read('0')
    await expect(app.getByRole('group', { name: 'Working, 345 by 320, light' })).toExist()
    await app.getByRole('spinbutton', { name: 'Height' }).tap()
    await read('345')
    await width.tap()
    await width.fill('')
    await button('IME Enter').tap()
    await button('IME Escape').tap()
    await read('empty')
    await button('Escape').tap()
    await read('345')
    await width.fill('')
    await button('Enter').tap()
    await read('345')
  },
  { targets: ['web'] },
)

test(
  'clearing preview search reveals the chosen example in a long list without taking focus',
  async () => {
    const app = await open({ path: path + '?inputs=long-list', width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await app.getByRole('textbox', { name: 'Search' }).fill('Compact')
    await button('Enter').tap()
    await expect(app.getByText('Badge / Compact')).toExist()
    await button('Escape').tap()
    await expect(button('Sample 0')).toExist()
    await expect(app.getByTestId('focus')).toHaveText('Search')
    await button('Measure panel').tap()
    await app.clock.advance(100)
    await expect(app.getByTestId('panel-metrics')).toHaveText('Compact visible')
  },
  { targets: ['web'] },
)

test(
  'long preview names fit the sidebar and comparison at minimum width',
  async () => {
    const app = await open({ path: path + '?inputs=names', width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await button('CheckoutConfirmationButton · Compare').tap()
    await app.clock.settle()
    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Names fit')
    await button('LOYALTY_CARD_VERIFICATION_REQUIRED').tap()
    await expect(
      app.getByText('CheckoutConfirmationButton / LOYALTY_CARD_VERIFICATION_REQUIRED'),
    ).toExist()
  },
  { targets: ['web'] },
)

test(
  'long action names and errors fit the preview inspector',
  async () => {
    const app = await open({ path: path + '?inputs=action-names', width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Action example').tap()
    await button('Working').tap()
    await button('RebuildDevelopmentWorkspaceSearchIndexForAllConnectedProjects').tap()
    await expect(app.getByRole('alert')).toHaveText(
      'DevelopmentWorkspaceSearchIndexRebuildUnavailable',
    )

    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Actions fit')
  },
  { targets: ['web'] },
)

test(
  'preview copies long generated class lists without cutting off the final tokens',
  async () => {
    const app = await open({ path: path + '?inputs=clipboard', width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })
    const copy = button('Copy classes at Card.tsx:8')

    await button('Examples').tap()
    await button('Working').tap()
    await button('Classes at Card.tsx:8').tap()
    await copy.tap()
    await expect(app.getByText('Could not copy classes')).toExist()
    await copy.tap()

    const copied = await app.getByTestId('panel-metrics').text()

    expect(copied.split(' ').length).toBe(40)
    expect(copied.endsWith('responsive_style_39')).toBe(true)
  },
  { targets: ['web'] },
)

test(
  'preview list arrows move across groups without replacing the selected example',
  async () => {
    const app = await open({ path: path + '?inputs=preview-keys', width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })
    const focus = app.getByTestId('focus')

    await button('Examples').tap()

    async function expectSingleTabStop() {
      await button('Measure panel').tap()
      await expect(app.getByTestId('panel-metrics')).toHaveText('1')
    }

    await expectSingleTabStop()
    await button('Working').tap()
    await button('ArrowDown').tap()
    await expect(focus).toHaveText('Compact')
    await button('ArrowUp').tap()
    await expect(focus).toHaveText('Working')
    await button('Home').tap()
    await expect(focus).toHaveText('Samples · Compare')
    await button('End').tap()
    await expect(focus).toHaveText('Compact')
    await expect(app.getByText('Samples / Working')).toExist()
    await button('Cmd+f').tap()
    await app.getByRole('textbox', { name: 'Search' }).fill('Samples')
    await expectSingleTabStop()
    await button('ArrowDown').tap()
    await expect(focus).toHaveText('Removed')
    await expect(app.getByText('Samples / Working')).toExist()
    await button('End').tap()
    await expect(focus).toHaveText('Working')
    await button('Cmd+f').tap()
    await app.getByRole('textbox', { name: 'Search' }).fill('Compact')
    await expectSingleTabStop()
    await button('ArrowDown').tap()
    await expect(focus).toHaveText('Compact')
    await expect(app.getByText('Samples / Working')).toExist()
    await button('Clear search').tap()
    await expectSingleTabStop()
    await button('Working').tap()
    await button('ArrowDown').tap()
    await expect(focus).toHaveText('Compact')
  },
  { targets: ['web'] },
)

test(
  'Enter opens the first matching preview and ignores unfinished input and empty results',
  async () => {
    const app = await open({ path: path + '?inputs=ime', width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })
    const search = app.getByRole('textbox', { name: 'Search' })

    await button('Examples').tap()
    await button('Working').tap()
    await search.fill('Compact')
    await button('IME Enter').tap()
    await expect(app.getByText('Samples / Working')).toExist()
    await button('Enter').tap()
    await expect(app.getByText('Badge / Compact')).toExist()
    await expect(app.getByTestId('focus')).toHaveText('Search')
    await search.fill('no-match')
    await button('Enter').tap()
    await expect(app.getByText('Badge / Compact')).toExist()
    await search.fill('Samples')
    await button('Shift+Enter').tap()
    await expect(app.getByText('Badge / Compact')).toExist()
    await button('Enter').tap()
    await expect(app.getByText('Samples / Removed')).toExist()
    await search.fill('Working')
    await button('Enter').tap()
    await expect(app.getByText('Samples / Working')).toExist()
    await button('Escape').tap()
    await button('Enter').tap()
    await expect(app.getByText('Samples / Working')).toExist()
  },
  { targets: ['web'] },
)

test(
  'clearing component search returns focus and Escape restores all preview names',
  async () => {
    const app = await open({ path: path + '?inputs=search', width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })
    const search = app.getByRole('textbox', { name: 'Search' })

    await button('Examples').tap()
    await expect(button('Badge · Compare')).toHaveCount(0)
    await expect(app.getByRole('heading', { name: 'Badge' })).toExist()
    await button('Compact').tap()
    await expect(app.getByText('Badge / Compact')).toExist()
    await button('Working').tap()
    await button('Cmd+f').tap()
    await expect(app.getByTestId('focus')).toHaveText('Search')
    await search.fill('components/checkout/Compact.preview.tsx:1')
    await expect(button('Compact')).toExist()
    await expect(button('Working')).toHaveCount(0)
    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Fits')
    await search.fill('no-match')
    await button('Cmd+f').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('no-match')
    await button('Clear search').tap()
    await button('Home').tap()
    await expect(app.getByTestId('focus')).toHaveText('Search')
    await search.fill('Removed')
    await expect(button('Samples · Compare')).toExist()
    await expect(button('Working')).toHaveCount(0)
    await button('Escape').tap()
    await expect(button('Working')).toExist()
    await expect(button('Clear search')).toHaveCount(0)
    await expect(app.getByText('Size medium')).toExist()
  },
  { targets: ['web'] },
)

test(
  'preview actions explain a temporary block and reuse the original draft on recovery',
  async () => {
    const app = await open({ path: path + '?inputs=ime', width: 1160, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })
    const reason = app.getByText('Reconnect to rename.')

    await button('Rename example').tap()
    await button('Working').tap()
    await app.clock.settle()
    await app.clock.advance(1100)

    const configure = button('Configure Rename')
    const focused = async (name: string) => {
      await button('Read focus').tap()
      await expect(app.getByTestId('focus')).toHaveText(name)
    }

    await configure.tap()
    await focused('name')
    await button('Escape').tap()
    await focused('Configure Rename')
    await configure.tap()
    await button('Cancel').tap()
    await focused('Configure Rename')
    await configure.tap()
    await app.getByRole('textbox', { name: 'name' }).fill('Sample')
    await button('IME Escape').tap()
    await expect(button('Run Rename')).toExist()
    await button('Disconnect').tap()
    await app.clock.advance(1100)
    await expect(reason).toExist()
    await button('Reconnect').tap()
    await app.clock.advance(1100)
    await expect(reason).toHaveCount(0)
    await button('Run Rename').tap()
    await expect(app.getByTestId('renamed')).toHaveText('Sample')
    await focused('Configure Rename')
  },
  { targets: ['web'] },
)

test(
  'a pending source request cannot report a failure against another example',
  async () => {
    const app = await open({ path: path + '?inputs=requests', width: 1160, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })
    const error = app.getByText('Cannot open source')

    await button('Examples').tap()
    await button('Working').tap()
    await button('Open source').tap()
    await expect(button('Opening…')).toExist()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Opening…')
    await button('Compact').tap()
    await button('Open source').tap()
    await button('Reject request').tap()
    await app.clock.settle()
    await expect(error).toHaveCount(0)
    await expect(button('Opening…')).toExist()
    await button('Reject request').tap()
    await app.clock.settle()
    await expect(error).toExist()
    await expect(button('Open source')).toExist()
  },
  { targets: ['web'] },
)

test(
  'preview reload preserves edits through failure and resets them after a successful retry',
  async () => {
    const app = await open({ path: path + '?inputs=requests', width: 1160, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await button('Working').tap()
    await app.getByRole('combobox', { name: 'size' }).tap()
    await app.getByRole('option', { name: 'large' }).tap()
    await button('Reload').tap()
    await expect(button('Reloading…')).toExist()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Reloading…')
    await expect(app.getByText('Size large')).toExist()
    await button('Reject request').tap()
    await app.clock.settle()
    await expect(app.getByText('Reload failed')).toExist()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Reload')
    await expect(app.getByText('Size large')).toExist()
    await button('Reload').tap()
    await expect(app.getByText('Reload failed')).toHaveCount(0)
    await button('Complete request').tap()
    await app.clock.settle()
    await expect(app.getByText('Size medium')).toExist()
    await expect(button('Reload')).toExist()
  },
  { targets: ['web'] },
)

test(
  'preview commands with the same name run by group and identify the result',
  async () => {
    const app = await open({ path, width: 840, height: 580 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Rename example').tap()
    await button('Working').tap()
    await button('Restore · Project').tap()
    await expect(app.getByTestId('renamed')).toHaveText('Project')
    await button('Restore · Example').tap()
    await expect(app.getByTestId('renamed')).toHaveText('Example')
    await expect(app.getByText('Restore · Example · succeeded')).toExist()
  },
  { targets: ['web'] },
)

test(
  'a delayed preview command preserves focus while running and leaves later focus alone',
  async () => {
    const app = await open({ path: path + '?inputs', width: 1160, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Rename example').tap()
    await button('Working').tap()
    await button('Hold rename').tap()
    await button('Configure Rename').tap()
    await app.getByRole('textbox', { name: 'name' }).fill('Later')
    await button('Run Rename').tap()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Run Rename')
    await button('Finish rename').tap()
    await expect(app.getByTestId('renamed')).toHaveText('Later')
    await expect(button('Configure Rename')).toExist()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Hold rename')
  },
  { targets: ['web'] },
)

test(
  'a narrow comparison reveals the matching example and keeps the inspector in sync',
  async () => {
    const app = await open({ path: path + '?inputs=compare', width: 840, height: 600 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()
    const search = app.getByRole('textbox', { name: 'Search' })

    async function check(name: string) {
      await tap('Samples · Compare')
      await app.clock.settle()
      await expect(app.getByText('Samples / ' + name)).toExist()

      await tap('Measure panel')
      await app.clock.advance(100)
      await expect(app.getByTestId('panel-metrics')).toHaveText('Inspect ' + name + ' visible')
    }

    await tap('Examples')
    await tap('Working')
    await check('Working')
    await search.fill('Removed')
    await check('Removed')
    await search.fill('Working')
    await check('Working')
    await expect(app.getByRole('button', { name: 'Inspect Removed' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'preview loader failures leave navigation available even without a readable message',
  async () => {
    const app = await open({ path: path + '?inputs=broken', width: 840, height: 520 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await tap('Examples')
    await expect(app.getByRole('alert')).toHaveText(
      'TypeError: CheckoutConfirmationComponentUnavailable',
    )

    await app.getByRole('spinbutton', { name: 'Width' }).fill('96')
    await tap('Measure panel')
    await expect(app.getByTestId('panel-metrics')).toHaveText('Fits')
    await tap('Compact')
    await expect(app.getByRole('alert')).toHaveText('Could not load Compact.')
    await tap('Working')
    await expect(app.getByText('Size medium')).toExist()
    await expect(app.getByRole('alert')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'correcting a preview prop recovers a render error without resetting the example',
  async () => {
    const app = await open({ path, width: 840, height: 520 })
    const button = (name: string) => app.getByRole('button', { name })
    const size = async (value: string) => {
      await app.getByRole('combobox', { name: 'size' }).tap()
      await app.getByRole('option', { name: value }).tap()
    }

    await button('Examples').tap()
    await button('Working').tap()
    await size('invalid')
    await expect(app.getByRole('alert')).toHaveText('Unsupported size')
    await size('large')
    await expect(app.getByText('Size large')).toExist()
    await size('blank')
    await expect(app.getByRole('alert')).toHaveText('Could not render this preview.')
    await button('Revert size').tap()
    await expect(app.getByText('Size medium')).toExist()
    await expect(app.getByRole('alert')).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'a pending preview action stays with its card and can retry a rejected run',
  async () => {
    const app = await open({ path, width: 1160, height: 700 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Action example').tap()
    await button('Working').tap()
    await button('Samples · Compare').tap()
    await button('Generate').tap()
    await expect(button('Running Generate…')).toExist()
    await button('Inspect Removed').tap()
    await expect(button('Generate')).toExist()
    await button('Inspect Working').tap()
    await expect(button('Running Generate…')).toExist()
    await button('Reject generation').tap()
    await expect(app.getByRole('alert')).toHaveText('Generator unavailable')
    await button('Generate').tap()
    await expect(app.getByRole('alert')).toHaveCount(0)
    await button('Finish generation').tap()
    await expect(app.getByText('Generated')).toExist()
    await button('Generate').tap()
    await button('Replace generator').tap()
    await button('Reject generation').tap()
    await expect(app.getByRole('alert')).toHaveCount(0)
    await button('Generate').tap()
    await expect(app.getByText('Replacement ran')).toExist()
  },
  { targets: ['web'] },
)
