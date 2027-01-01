import { mkdtemp, rm, utimes } from 'node:fs/promises'
import { resolve } from 'node:path'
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
                group: 'Basket',
                source: 'checkout.gallery.ts',
                output: 'cart.empty.png',
              },
              {
                ...entry,
                id: 'cart.done',
                group: 'Basket',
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
    await expect(app.getByText('missing')).toHaveCount(2)
    await expect(app.getByText('Expected file')).toHaveCount(0)
    await search.fill('BASKET')
    await expect(app.getByText('2 of 3')).toExist()
    await search.fill('  Basket   MISSING screenshot  ')
    await expect(app.getByText('1 of 3')).toExist()
    await expect(button('Empty state, cart.empty')).toExist()
    await search.fill('  CART.EMPTY  ')
    await expect(app.getByText('1 of 3')).toExist()
    await expect(button('Empty state, feed.empty')).toHaveCount(0)
    await expect(app.getByText('cart.empty.png')).toHaveCount(0)
    await button('Empty state, cart.empty').tap()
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
      path: path + '?inputs=ime',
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
    await button('ArrowDown').tap()
    await focused('Empty, Cart.empty')
    await button('Feed').tap()
    await search.fill('Empty')
    await button('ArrowDown').tap()
    await focused('Empty, Feed.empty')
    await search.tap()
    await button('IME Enter').tap()
    await expect(card).toExist()
    await button('Enter').tap()
    await expect(app.getByText('Feed.png')).toExist()
    await expect(button('Next capture')).toHaveCount(0)
    await focused('Back to gallery')
    await button('Escape').tap()
    await focused('Empty, Feed.empty')
    await card.tap()
    await button('Back to gallery').tap()
    await focused('Empty, Feed.empty')
    await search.tap()
    await search.fill('unknown')
    await button('ArrowDown').tap()
    await focused('Search captures')
    await button('Enter').tap()
    await expect(app.getByText('No matching captures.')).toExist()
    await button('Ctrl+f').tap()
    await expect(app.getByTestId('panel-metrics')).toHaveText('unknown')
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

function serveClip({ failFirst = false } = {}) {
  let attempts = 0
  let catalogs = 0

  return Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url)
      const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }

      if (pathname === '/') {
        const title = ++catalogs === 1 ? clip.title : 'Updated clip'

        return Response.json({ project: 'Store', entries: [{ ...clip, title }] }, { headers })
      }

      if (pathname === '/' + clip.media) {
        attempts++
        if (!failFirst || attempts > 1) {
          return new Response(Bun.file('../../sandbox/public/video/clip.mp4'), { headers })
        }
      }

      return new Response(null, { status: 404, headers })
    },
  })
}

test(
  'Gallery videos start muted and the Mute control updates the playback surface',
  async () => {
    const server = serveClip()

    try {
      const app = await open({ path: path + '?inputs=mute&mediaPort=' + server.port })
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
    } finally {
      server.stop(true)
    }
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
  'Gallery retries a missing clip and plays, pauses and seeks in the browser',
  async () => {
    const server = serveClip({ failFirst: true })

    try {
      const app = await open({
        width: 340,
        height: 550,
        path: path + '?inputs=playback&mediaPort=' + server.port,
      })

      const button = (name: string) => app.getByRole('button', { name })

      await button('Catalog').tap()

      const search = app.getByRole('textbox', { name: 'Search captures' })

      await waitFor(button('Retry'), 'unavailable video')
      await button('Measure panel').tap()
      await expect(app.getByTestId('panel-metrics')).toHaveText('Compact retry')
      await search.fill('video unavailable')
      await button('Reload').tap()
      await button('Updated clip').tap()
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
      await button('Back to gallery').tap()
      await expect(app.getByText('No matching captures.')).toExist()
      await button('Read focus').tap()
      await expect(app.getByTestId('focus')).toHaveText('Search captures')
      await search.fill('video ready')
      await expect(button('Updated clip')).toExist()
    } finally {
      server.stop(true)
    }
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
      const app = await open({
        path: path + '?inputs&mediaPort=' + server.port,
        width: 380,
        height: 520,
      })

      const button = (name: string) => app.getByRole('button', { name })
      const unavailable = app.getByText('Screenshot unavailable')
      const search = app.getByRole('textbox', { name: 'Search captures' })

      await button('Catalog').tap()
      await waitFor(unavailable, 'unavailable screenshot')
      await search.fill('unavailable')
      await expect(app.getByText('unavailable')).toHaveCount(0)
      await expect(button('Retry')).toHaveCount(0)
      await button('Reload').tap()
      await button('Report').tap()
      await waitFor(button('Retry'), 'still unavailable after reloading')
      await expect(button('Fit width')).toHaveCount(0)
      restored = true
      await button('Retry').tap()
      await waitFor(button('Fit width'), 'restored screenshot')
      await button('Fit width').tap()
      await expect(unavailable).toHaveCount(0)
      expect(served).toBe(true)
      await button('Export').tap()
      await waitFor(button('Cancel save'), 'save prompt')
      await button('Read focus').tap()
      await expect(app.getByTestId('focus')).toHaveText('Exporting…')
      await button('Cancel save').tap()
      await expect(app.getByText('Export cancelled.')).toExist()
      await button('Back to gallery').tap()
      await expect(app.getByText('No matching captures.')).toExist()
      await search.fill('ready')
      await button('Report').tap()
      project = 'Workspace'
      await button('Reload').tap()
      await waitFor(app.getByText('Workspace'), 'updated project')
      await button('Read focus').tap()
      await expect(app.getByTestId('focus')).toHaveText('Reload')
      await expect(button('Clear search')).toHaveCount(0)
      await expect(button('Report')).toExist()
      await expect(button('Back to gallery')).toHaveCount(0)
    } finally {
      server.stop(true)
    }
  },
  { targets: ['web'] },
)

test(
  'Gallery keeps search visible at the end of a long catalog and reveals the first match',
  async () => {
    const entries = Array.from({ length: 40 }, (_, index) => ({
      ...shot,
      id: 'state-' + index,
      title: 'State ' + index,
      status: 'missing',
      media: undefined,
    }))

    const app = await open({
      path: path + '?inputs=gallery-scroll',
      width: 360,
      height: 520,
      fetch: {
        'https://gallery.invalid/': { body: JSON.stringify({ project: 'Store', entries }) },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })
    const metrics = app.getByTestId('panel-metrics')

    await button('Catalog').tap()
    await button('State 39').tap()
    await button('Back to gallery').tap()
    await button('Measure panel').tap()
    await expect(metrics).toHaveText('Last capture')
    await app.getByRole('textbox', { name: 'Search captures' }).fill('State 1')
    await button('Measure panel').tap()
    await expect(metrics).toHaveText('First match')
  },
  { targets: ['web'] },
)

test(
  'Gallery keeps capture groups in a keyboard accessible menu in a large catalog',
  async () => {
    const entries = Array.from({ length: 20 }, (_, index) => ({
      ...shot,
      id: 'state-' + index,
      title: 'State ' + index,
      group: 'Checkout flow ' + index,
      status: 'missing',
      media: undefined,
    }))

    const app = await open({
      path: path + '?inputs',
      width: 360,
      height: 520,
      fetch: {
        'https://gallery.invalid/': { body: JSON.stringify({ project: 'Store', entries }) },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })
    const group = button('Capture group, All captures')

    await button('Catalog').tap()
    await expect(app.getByText('report.png')).toHaveCount(0)
    await group.tap()
    await app.getByRole('menuitem', { name: 'Checkout flow 19' }).tap()
    await expect(app.getByText('1 of 20')).toExist()
    await expect(button('State 19')).toExist()
    await button('State 19').tap()
    await button('Back to gallery').tap()
    await button('Capture group, Checkout flow 19').tap()
    await app.getByRole('menuitem', { name: 'All captures' }).tap()
    await expect(app.getByText('20 captures')).toExist()
    await button('ArrowDown, End, Enter').tap()
    await expect(app.getByText('1 of 20')).toExist()
    await expect(button('State 19')).toExist()
  },
  { targets: ['web'] },
)

test(
  'Gallery arrow keys keep working when the focused toolbar control disappears',
  async () => {
    const app = await open({
      path: path + '?inputs=ime',
      width: 640,
      height: 740,
      fetch: {
        ...reportCaptures(),
        'https://gallery.invalid/report.png': { status: 404 },
      },
    })

    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await tap('Catalog')
    await tap('Report')
    await tap('Fit width')
    await tap('ArrowRight')
    await tap('Read focus')
    await expect(app.getByTestId('focus')).toHaveText('Fit width')
    await tap('ArrowRight')
    await expect(app.getByText('pending.png')).toExist()
    await tap('Read focus')
    await expect(app.getByTestId('focus')).toHaveText('Back to gallery')
    await tap('ArrowRight')
    await expect(app.getByText('Report')).toExist()
    await tap('Export')
    await expect(app.getByText('Unable to export media.')).toExist()
    await tap('ArrowLeft')
    await expect(app.getByText('pending.png')).toExist()
    await tap('Read focus')
    await expect(app.getByTestId('focus')).toHaveText('Back to gallery')
    await tap('IME Escape')
    await expect(app.getByRole('button', { name: 'Back to gallery' })).toExist()
    await tap('Escape')
    await expect(app.getByRole('button', { name: 'Report' })).toExist()
  },
  { targets: ['web'] },
)

test(
  'Gallery keeps long group names out of the way in a short window',
  async () => {
    const groups = [
      'Account creation and verification',
      'Payment methods and checkout',
      'Order tracking and returns',
    ]

    const entries = groups.map((group, index) => ({
      ...shot,
      group,
      title: 'Report ' + index,
      id: 'report-' + index,
    }))

    const app = await open({
      path: path + '?inputs=short-gallery',
      width: 380,
      height: 340,
      fetch: {
        ...reportCaptures(),
        'https://gallery.invalid/': { body: JSON.stringify({ project: 'Store', entries }) },
      },
    })

    const tap = (name: string) => app.getByRole('button', { name }).tap()

    await tap('Catalog')
    await expect(app.getByRole('button', { name: 'Report 0' })).toExist()
    await tap('Capture group, All captures')
    await app.getByRole('menuitem', { name: groups[1] }).tap()
    await expect(app.getByText('1 of 3')).toExist()
    await tap('Measure panel')
    await expect(app.getByTestId('panel-metrics')).toHaveText('Thumbnail fits')
    await tap('Report 1')
    await tap('Capture details')
    await tap('Measure panel')
    await expect(app.getByTestId('panel-metrics')).toHaveText('Details fit')
    await expect(app.getByRole('button', { name: 'Next capture' })).toHaveCount(0)
  },
  { targets: ['web'] },
)

test(
  'Gallery follows an inspector screenshot from missing to ready, stale and recaptured',
  async () => {
    const cwd = await mkdtemp(resolve('.one/gallery-'))
    const recipe = resolve('../scripts/inspector.gallery.ts')
    const output = resolve(cwd, 'artifacts/gallery/web/light/inspector.form.png')
    const headers = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }

    // Use the CLI catalog in an isolated fixture. The desktop server rejects browser requests.
    let entries: unknown[]

    async function refreshCatalog() {
      const cli = Bun.spawn(
        ['bun', resolve('../gallery/cli.web.js'), 'list', 'inspector.form', '--json'],
        { cwd, stdout: 'pipe', stderr: 'inherit' },
      )

      const content = await new Response(cli.stdout).text()

      expect(await cli.exited).toBe(0)
      entries = JSON.parse(content)
    }

    const server = Bun.serve({
      hostname: '127.0.0.1',
      port: 0,
      fetch(request) {
        const { pathname } = new URL(request.url)

        if (pathname === '/') {
          return Response.json({ project: 'Studio', entries }, { headers })
        }

        return pathname === '/inspector.form.png'
          ? new Response(Bun.file(output), { headers })
          : new Response(null, { status: 404, headers })
      },
    })

    try {
      await Bun.write(resolve(cwd, 'package.json'), '{"name":"Studio"}')
      await Bun.write(
        resolve(cwd, 'scripts/gallery.ts'),
        'export { default } from ' + JSON.stringify(recipe),
      )

      await refreshCatalog()

      const app = await open({ path: path + '?mediaPort=' + server.port, width: 380, height: 500 })
      const tap = (name: string) => app.getByRole('button', { name }).tap()
      const search = app.getByRole('textbox', { name: 'Search captures' })
      const report = app.getByRole('button', { name: 'Report settings' })

      await tap('Catalog')
      await waitFor(app.getByText('missing'), 'missing inspector image')

      const now = Date.now() / 1000

      await Bun.write(output, Bun.file('../../sandbox/public/video/poster.png'))
      await utimes(output, now, now + 5)
      await search.fill('ready')
      await expect(report).toHaveCount(0)
      await refreshCatalog()
      await tap('Reload')
      await waitFor(report, 'new capture')
      await report.tap()

      const source = resolve(cwd, 'sandbox/routes/review.tsx')

      await Bun.write(source, 'export default function Review(){ return null }')
      await utimes(source, now, now + 10)
      await refreshCatalog()
      await tap('Reload')
      await waitFor(app.getByText('stale'), 'source edit')
      await tap('Back to gallery')
      await expect(app.getByText('No matching captures.')).toExist()
      await utimes(output, now, now + 20)
      await refreshCatalog()
      await tap('Reload')
      await waitFor(report, 'recaptured image')
    } finally {
      server.stop(true)
      await rm(cwd, { recursive: true, force: true })
    }
  },
  { targets: ['web'] },
)
