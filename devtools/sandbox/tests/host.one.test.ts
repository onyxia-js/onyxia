import { expect, open, test } from 'one/test'
import { waitFor } from '../../tests/wait'

const path = '/devtools-host'

test(
  'Gallery keeps export pending and recovers after cancellation or unavailable saving',
  async () => {
    const app = await open({
      path,
      fetch: {
        'https://gallery.invalid/': {
          body: JSON.stringify({
            project: 'Example',
            entries: [
              {
                id: 'home',
                title: 'Home',
                group: 'Screens',
                media: 'home.png',
                kind: 'shot',
                output: 'home.png',
                source: 'app.tsx',
                platform: 'web',
                appearance: 'light',
                status: 'ready',
                updated: 1,
              },
              {
                id: 'profile',
                title: 'Profile',
                group: 'Screens',
                kind: 'shot',
                output: 'profile.png',
                source: 'app.tsx',
                platform: 'web',
                appearance: 'light',
                status: 'missing',
                updated: 0,
              },
            ],
          }),
        },
        'https://gallery.invalid/home.png': { body: 'PNG' },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })

    await button('Catalog').tap()
    await app.clock.settle()
    await expect(button('All captures')).toHaveCount(0)
    await expect(button('Screens')).toHaveCount(0)
    await button('Home').tap()
    await expect(app.getByText('home.png')).toHaveCount(0)
    await button('Capture details').tap()
    await expect(app.getByText('home.png')).toExist()
    await button('Capture details').tap()

    const save = async (response: string) => {
      await button('Export').tap()
      await app.clock.settle()
      await expect(button('Exporting…')).toExist()
      await expect(app.getByTestId('receipt')).toHaveText('home.png 80,78,71')
      await button(response).tap()
      await app.clock.settle()
      await expect(button('Export')).toExist()
    }

    await save('Cancel save')
    await expect(app.getByText('Export cancelled.')).toExist()
    await save('Report unsupported')
    await expect(app.getByText('Export unavailable on this device.')).toExist()
    await save('Complete save')
    await expect(app.getByText('Export unavailable on this device.')).toHaveCount(0)
    await expect(app.getByText('Exported')).toExist()
    await button('Next capture').tap()
    await expect(app.getByText('profile.png')).toExist()
    await expect(app.getByText('Exported')).toHaveCount(0)
    await expect(button('Export')).toHaveCount(0)
  },
  { targets: ['headless', 'web'] },
)

test(
  'empty component window can be pinned and unpinned',
  async () => {
    const app = await open({ path, width: 1160, height: 740 })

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
    await expect(app.getByRole('alert')).toHaveText('Error: Missing Removed')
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
  'Gallery distinguishes repeated titles and keeps the group and search when returning from a capture',
  async () => {
    const entry = {
      title: 'Empty state',
      kind: 'shot',
      platform: 'web',
      appearance: 'light',
      status: 'missing',
      updated: 0,
    }

    const app = await open({
      path,
      fetch: {
        'https://gallery.invalid/': {
          body: JSON.stringify({
            project: 'Example',
            entries: [
              {
                ...entry,
                id: 'feed.empty',
                group: 'feed',
                source: 'feed.gallery.ts',
                output: 'feed.empty.png',
              },
              {
                ...entry,
                id: 'cart.empty',
                group: 'cart',
                source: 'checkout.gallery.ts',
                output: 'cart.empty.png',
              },
              {
                ...entry,
                id: 'cart.done',
                group: 'cart',
                source: 'checkout.gallery.ts',
                output: 'cart.done.png',
                title: 'Order placed',
                status: 'ready',
                media: 'cart.done.png',
                updated: 1,
              },
            ],
          }),
        },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })
    const search = app.getByRole('textbox', { name: 'Search captures' })

    await button('Catalog').tap()
    await app.clock.settle()
    await expect(button('Empty state, feed.empty')).toExist()
    await expect(button('Empty state, cart.empty')).toExist()
    await expect(app.getByText('3 captures')).toExist()
    await expect(app.getByText('Expected file')).toHaveCount(2)
    await search.fill('  CART.EMPTY  ')
    await expect(app.getByText('1 of 3')).toExist()
    await expect(button('Empty state, feed.empty')).toHaveCount(0)
    await app.getByText('cart.empty.png').tap()
    await expect(button('Back to gallery')).toExist()
    await expect(app.getByText('cart.empty.png')).toExist()
    await button('Back to gallery').tap()
    await expect(button('Order placed')).toHaveCount(0)
    await button('feed').tap()
    await expect(app.getByText('No matching captures.')).toExist()
    await button('Clear search').tap()
    await expect(button('Empty state, feed.empty')).toExist()
    await expect(button('Empty state, cart.empty')).toHaveCount(0)
    await button('All captures').tap()
    await search.fill('screenshot')
    await expect(app.getByText('3 captures')).toExist()
    await search.fill('CART.DONE.PNG')
    await expect(app.getByText('1 of 3')).toExist()
    await expect(button('Order placed')).toExist()
    await search.fill('checkout.gallery.ts')
    await expect(button('Empty state, cart.empty')).toExist()
    await expect(button('Order placed')).toExist()
    await expect(button('Empty state, feed.empty')).toHaveCount(0)
    await search.fill('missing')
    await expect(button('Order placed')).toHaveCount(0)
    await search.fill('order placed')
    await expect(button('Order placed')).toExist()
    await expect(button('Empty state, cart.empty')).toHaveCount(0)
  },
  { targets: ['headless'] },
)

test(
  'resetting a failed comparison retries only that example and keeps the other edits',
  async () => {
    const app = await open({ path, width: 1160, height: 740 })
    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await tap('Examples')
    await app.clock.settle()
    await expect(app.getByRole('alert')).toHaveText('Error: Missing Removed')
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
  'the connection screen confirms copying the sandbox command',
  async () => {
    const app = await open({ path: '/devtools-host', clipboard: '' })

    await app.getByRole('button', { name: 'Connection' }).tap()
    await expect(app.getByText('bun run sandbox')).toExist()
    await app.getByRole('button', { name: 'Copy sandbox command' }).tap()
    await expect(app.getByText('Copied')).toExist()
  },
  { targets: ['web'] },
)

test(
  'preview size fields allow temporary blanks and recover the last valid width on blur',
  async () => {
    const app = await open({ path: path + '?inputs', width: 1160, height: 740 })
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
    await button('Enter').tap()
    await read('345')
  },
  { targets: ['web'] },
)

test(
  'clearing component search returns focus and Escape restores all preview names',
  async () => {
    const app = await open({ path: path + '?inputs', width: 840, height: 480 })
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
    await search.fill('no-match')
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
    const app = await open({ path, width: 1160, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })
    const reason = app.getByText('Reconnect to rename.')

    await button('Rename example').tap()
    await button('Working').tap()
    await app.clock.settle()
    await app.clock.advance(1100)
    await button('Configure Rename').tap()
    await app.getByRole('textbox', { name: 'name' }).fill('Sample')
    await button('Disconnect').tap()
    await app.clock.advance(1100)
    await expect(reason).toExist()
    await button('Reconnect').tap()
    await app.clock.advance(1100)
    await expect(reason).toHaveCount(0)
    await button('Run Rename').tap()
    await expect(app.getByTestId('renamed')).toHaveText('Sample')
  },
  { targets: ['web'] },
)

test(
  'Gallery returns focus to the opened card and clears search without changing groups',
  async () => {
    const entries = ['Cart', 'Feed'].map((group) => ({
      group,
      title: 'Empty',
      id: group + '.empty',
      source: 'empty.gallery.ts',
      output: group + '.png',
      kind: 'shot',
      platform: 'web',
      appearance: 'light',
      status: 'missing',
      updated: 0,
    }))

    const app = await open({
      path: path + '?inputs',
      fetch: {
        'https://gallery.invalid/': { body: JSON.stringify({ project: 'Store', entries }) },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })
    const search = app.getByRole('textbox', { name: 'Search captures' })
    const card = button('Empty, Feed.empty')
    const focused = async (name: string) => {
      await button('Home').tap()
      await expect(app.getByTestId('focus')).toHaveText(name)
    }

    await button('Catalog').tap()
    await card.tap()
    await expect(button('Fit width')).toHaveCount(0)
    await button('ArrowRight').tap()
    await expect(app.getByText('Cart.png')).toExist()
    await button('ArrowLeft').tap()
    await expect(app.getByText('Feed.png')).toExist()
    await button('Previous capture').tap()
    await focused('Previous capture')
    await button('Escape').tap()
    await focused('Empty, Cart.empty')
    await button('Ctrl+f').tap()
    await focused('Search captures')
    await button('Feed').tap()
    await card.tap()
    await expect(button('Next capture')).toHaveCount(0)
    await focused('Back to gallery')
    await button('Escape').tap()
    await focused('Empty, Feed.empty')
    await card.tap()
    await button('Back to gallery').tap()
    await focused('Empty, Feed.empty')
    await search.tap()
    await search.fill('unknown')
    await expect(app.getByText('No matching captures.')).toExist()
    await button('Escape').tap()
    await expect(card).toExist()
    await expect(button('Empty, Cart.empty')).toHaveCount(0)
    await search.fill('unknown')
    await button('Clear search').tap()
    await focused('Search captures')
  },
  { targets: ['web'] },
)

test(
  'Gallery gives recovery instructions when a server returns an incomplete capture',
  async () => {
    const app = await open({
      path,
      fetch: {
        'https://gallery.invalid/': {
          body: JSON.stringify({
            project: 'Store',
            entries: [{ id: 'cart.empty', title: 'Empty' }],
          }),
        },
      },
    })

    await app.getByRole('button', { name: 'Catalog' }).tap()
    await app.clock.settle()
    await expect(
      app.getByText('Invalid catalog. Restart onyxia-gallery serve and reload.'),
    ).toExist()

    await expect(app.getByRole('button', { name: 'Reload' })).toExist()
    await expect(app.getByRole('textbox', { name: 'Search captures' })).toHaveCount(0)
  },
  { targets: ['headless', 'web'] },
)

const clip = {
  group: 'Feed',
  id: 'Feed.clip',
  title: 'Scroll',
  source: 'feed.gallery.ts',
  output: 'Feed.clip.mp4',
  media: 'Feed.clip.mp4',
  kind: 'video',
  platform: 'web',
  appearance: 'light',
  status: 'ready',
  updated: 1,
}

test(
  'Gallery videos start muted and the Mute control updates the playback surface',
  async () => {
    const app = await open({
      path: path + '?inputs',
      fetch: {
        'https://gallery.invalid/': {
          body: JSON.stringify({ project: 'Store', entries: [clip] }),
        },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })
    const checkMute = async (muted: boolean) => {
      await app.clock.settle()
      await button('Measure panel').tap()

      const icons = `play backFive forwardFive ${muted ? 'muted' : 'volume'}`

      expect(
        (await app.getByTestId('panel-metrics').text()).startsWith(
          `Muted ${muted}, pressed ${muted}, ${icons}`,
        ),
      ).toBe(true)
    }

    await button('Catalog').tap()
    await checkMute(true)
    await button('Mute').tap()
    await checkMute(false)
    await button('Mute').tap()
    await checkMute(true)
  },
  { targets: ['web'] },
)

const shot = {
  id: 'report',
  title: 'Report',
  group: 'Workspace',
  kind: 'shot',
  output: 'report.png',
  media: 'report.png',
  source: 'report.gallery.ts',
  platform: 'web',
  appearance: 'light',
  status: 'ready',
  updated: 1,
}

function reportCaptures() {
  return {
    'https://gallery.invalid/': {
      body: JSON.stringify({
        project: 'Studio',
        entries: [
          shot,
          { ...shot, id: 'copy', title: 'Copy' },
          {
            ...shot,
            id: 'pending',
            title: 'Pending',
            status: 'missing',
            media: undefined,
            output: 'pending.png',
          },
        ],
      }),
    },
    'https://gallery.invalid/report.png?v=1': {
      headers: { 'Content-Type': 'image/svg+xml' },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="600"><rect width="420" height="600" fill="#579"/></svg>',
    },
  }
}

test(
  'Gallery keeps search and capture controls compact in a narrow window',
  async () => {
    const app = await open({
      path: path + '?inputs=toolbar',
      width: 360,
      height: 520,
      fetch: reportCaptures(),
    })

    const button = (name: string) => app.getByRole('button', { name })
    const check = async () => {
      await button('Measure panel').tap()
      await expect(app.getByTestId('panel-metrics')).toHaveText('Fits')
    }

    await button('Catalog').tap()
    await expect(button('Report')).toExist()
    await check()
    await app.getByRole('textbox', { name: 'Search captures' }).fill('Report')
    await check()
    await button('Clear search').tap()
    await button('Report').tap()
    await expect(button('Export')).toExist()
    await check()
    await button('Back to gallery').tap()
    await expect(button('Reload')).toExist()
  },
  { targets: ['web'] },
)

test(
  'Gallery fits an open portrait screenshot below the toolbar in a short window',
  async () => {
    const app = await open({
      path: path + '?inputs=gallery',
      width: 940,
      height: 520,
      fetch: reportCaptures(),
    })

    const button = (name: string) => app.getByRole('button', { name })

    await button('Catalog').tap()
    await button('Report').tap()
    await app.clock.settle()
    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Fits')
    await button('Fit width').tap()
    await app.clock.settle()
    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Full width')
    await app.getByRole('region', { name: 'Screenshot' }).tap()
    await button('ArrowRight').tap()
    await expect(app.getByText('Copy')).toExist()
    await app.clock.settle()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Screenshot')
    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Full width')
    await button('ArrowLeft').tap()
    await expect(app.getByText('Report')).toExist()
    await button('ArrowLeft').tap()
    await expect(app.getByText('pending.png')).toExist()
    await button('Read focus').tap()
    await expect(app.getByTestId('focus')).toHaveText('Back to gallery')
    await button('Next capture').tap()
    await expect(app.getByText('Report')).toExist()
    await button('Fit width').tap()
    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Fits')
    await button('Fit width').tap()
    await button('Back to gallery').tap()
    await button('Report').tap()
    await app.clock.settle()
    await button('Measure panel').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('Fits')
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
    await button('Disconnect all').tap()
    await app.clock.settle()
    await expect(app.getByText('App disconnected')).toExist()
    await expect(title).toHaveText('DevTools')
    await button('Connect one').tap()
    await expect(app.getByRole('tab', { name: 'Actions' })).toExist()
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
    await app.getByText('111111').tap()
    await tab('Logs')
    await expect(app.getByText('First log')).toExist()
    await expect(app.getByText('Second log')).toHaveCount(0)
    await tab('Sessions')
    await expect(app.getByTestId('active-session-id')).toHaveText('111111')
    await button('StudioMobileApplicationDevelopment · Web · 222222').tap()
    await tab('Logs')
    await expect(app.getByText('Second log')).toExist()
    await expect(app.getByText('First log')).toHaveCount(0)
    await button('App session').tap()
    await expect(app.getByTestId('active-session-id')).toHaveText('222222')
    await app
      .getByRole('menuitem', { name: 'StudioMobileApplicationDevelopment · Web · 111111' })
      .tap()

    await tab('Logs')
    await expect(app.getByText('First log')).toExist()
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
  'Gallery retries a missing clip and plays, pauses and seeks in the browser',
  async () => {
    let attempts = 0
    const server = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      fetch(request) {
        const { pathname } = new URL(request.url)
        const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }

        if (pathname === '/') {
          return Response.json({ project: 'Store', entries: [clip] }, { headers })
        }

        if (pathname === '/' + clip.media) {
          attempts++
          if (attempts > 1) {
            return new Response(Bun.file('../../sandbox/public/video/clip.mp4'), { headers })
          }
        }

        return new Response(null, { status: 404, headers })
      },
    })

    try {
      const app = await open({ path: path + '?inputs=playback&mediaPort=' + server.port })
      const button = (name: string) => app.getByRole('button', { name })

      await button('Catalog').tap()
      await button('Retry').tap()
      await button('Play').tap()
      await button('Measure panel').tap()
      await expect(app.getByTestId('panel-metrics')).toHaveText('Playing')
      await button('Pause').tap()
      await expect(app.getByRole('slider', { name: 'Seek in seconds' })).toExist()

      const position = async (seconds: number) => {
        await app.clock.settle()
        await button('Measure panel').tap()
        await expect(app.getByTestId('panel-metrics')).toHaveText('Paused at ' + seconds)
      }

      await button('Forward 5 seconds').tap()
      await position(2)
      await button('Back 5 seconds').tap()
      await position(0)
      await button('Play').tap()
      await button('Pause').tap()
      await expect(button('Retry')).toHaveCount(0)
    } finally {
      server.stop(true)
    }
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
    await expect(app.getByText('Size large')).toExist()
    await button('Reject request').tap()
    await app.clock.settle()
    await expect(app.getByText('Reload failed')).toExist()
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
  'Gallery recovers a failed screenshot and resets the selection when the project changes',
  async () => {
    let project = 'Studio'
    let restored = false
    let served = false
    const server = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      fetch(request) {
        const { pathname } = new URL(request.url)
        const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }

        if (pathname === '/') {
          return Response.json({ project, entries: [shot] }, { headers })
        }

        if (pathname === '/' + shot.media && restored) {
          served = true
          return new Response(Bun.file('../../sandbox/public/video/poster.png'), { headers })
        }

        return new Response(null, { status: 404, headers })
      },
    })

    try {
      const app = await open({ path: path + '?mediaPort=' + server.port, width: 380, height: 520 })
      const button = (name: string) => app.getByRole('button', { name })
      const unavailable = app.getByText('Screenshot unavailable')
      const search = app.getByRole('textbox', { name: 'Search captures' })

      await button('Catalog').tap()
      await waitFor(unavailable, 'unavailable screenshot')
      await search.fill('unavailable')
      await expect(app.getByText('unavailable')).toHaveCount(0)
      await expect(button('Retry')).toHaveCount(0)
      await button('Report').tap()
      await expect(button('Fit width')).toHaveCount(0)
      restored = true
      await button('Retry').tap()
      await waitFor(button('Fit width'), 'restored screenshot')
      await button('Fit width').tap()
      await expect(unavailable).toHaveCount(0)
      expect(served).toBe(true)
      project = 'Workspace'
      await button('Reload').tap()
      await waitFor(app.getByText('Workspace'), 'updated project')
      await expect(button('Clear search')).toHaveCount(0)
      await expect(button('Report')).toExist()
      await expect(button('Back to gallery')).toHaveCount(0)
    } finally {
      server.stop(true)
    }
  },
  { targets: ['web'] },
)
