import { mkdtemp, rm, utimes } from 'node:fs/promises'
import { resolve } from 'node:path'
import { expect, open, test } from 'one/test'
import { waitFor } from './wait'

test(
  'desktop Gallery filters, opens media, handles failed exports and recovers on reload',
  async () => {
    const base = {
      platform: 'web',
      appearance: 'light',
      source: 'demo.gallery.ts',
      updated: 1,
      kind: 'shot',
      status: 'missing',
    }

    const shot = {
      ...base,
      id: 'home.capture',
      group: 'Home',
      title: 'Home view',
      output: 'home.png',
      media: 'home.png',
      status: 'ready',
    }

    const missing = {
      ...base,
      id: 'empty',
      group: 'Checkout',
      title: 'Empty basket',
      output: 'empty.png',
    }

    const video = {
      ...base,
      id: 'pay',
      group: 'Checkout',
      title: 'Payment flow',
      output: 'pay.mp4',
      media: 'pay.mp4',
      kind: 'video',
      status: 'stale',
    }

    let entries = [shot, missing, video]
    let project = 'Gallery fixture'
    let online = false
    let imageAvailable = false
    let imageServed = false
    let videoAvailable = false
    let exported = false
    const server = Bun.serve({
      hostname: '127.0.0.1',
      port: 47831,
      fetch(request) {
        const url = new URL(request.url)

        if (url.pathname === '/home.png') {
          if (url.search) {
            if (!imageAvailable) {
              return new Response(null, { status: 404 })
            }

            imageServed = true
            return new Response(Bun.file('../sandbox/public/video/poster.png'))
          }

          // Exercise Export without opening the system Save dialog or writing a file.
          exported = true
          return new Response(null, { status: 404 })
        }

        if (url.pathname === '/pay.mp4') {
          return videoAvailable
            ? new Response(Bun.file('../sandbox/public/video/clip.mp4'))
            : new Response(null, { status: 404 })
        }

        return online ? Response.json({ project, entries }) : new Response(null, { status: 503 })
      },
    })

    try {
      const app = await open({ path: '/', appearance: 'dark' })
      const button = (name: string) => app.getByRole('button', { name })

      await button('Open Gallery').tap()
      await waitFor(
        app.getByText('Start onyxia-gallery serve in the app directory, then reload.'),
        'offline help',
      )

      online = true
      await button('Reload').tap()
      await waitFor(button('Home view'), 'reloaded catalog')

      const unavailable = app.getByText('Screenshot unavailable')

      await waitFor(unavailable, 'missing screenshot response')
      await app.getByRole('textbox', { name: 'Search captures' }).fill('unavailable')
      await waitFor(app.getByText('1 of 3'), 'unavailable screenshot filter')
      await expect(button('Home view')).toExist()
      await button('Clear search').tap()
      imageAvailable = true
      await button('Reload').tap()
      await waitFor(button('Reload'), 'catalog reload')
      await app.getByRole('textbox', { name: 'Search captures' }).fill('ready')
      await waitFor(app.getByText('1 of 3'), 'restored screenshot search')
      await expect(button('Home view')).toExist()
      await button('Clear search').tap()
      await app.clock.settle()
      expect(imageServed).toBe(true)
      await expect(unavailable).toHaveCount(0)
      await expect(app.getByText('ready')).toHaveCount(0)
      await expect(app.getByText('home.capture')).toHaveCount(0)
      await expect(app.getByText('demo.gallery.ts')).toHaveCount(0)
      await expect(button('Capture details')).toHaveCount(0)
      await expect(app.getByText('3 captures')).toExist()
      await expect(app.getByText('Expected file')).toExist()
      await button('Checkout').tap()
      await expect(button('Home view')).toHaveCount(0)
      await app.getByRole('textbox', { name: 'Search captures' }).fill('missing')
      await waitFor(button('Clear search'), 'capture search')
      await expect(button('Payment flow')).toHaveCount(0)
      await app.getByText('Expected file').tap()
      await waitFor(button('Back to gallery'), 'opened missing capture')
      await expect(button('Next capture')).toHaveCount(0)
      await expect(button('Export')).toHaveCount(0)
      await expect(app.getByText('empty.png')).toExist()
      await button('Capture details').tap()
      await expect(app.getByText('demo.gallery.ts')).toExist()
      await expect(app.getByText('empty.png')).toHaveCount(1)
      await button('Back to gallery').tap()
      await expect(button('Payment flow')).toHaveCount(0)
      await button('Clear search').tap()
      await waitFor(button('Payment flow'), 'cleared search')
      await expect(button('Home view')).toHaveCount(0)
      await button('Payment flow').tap()
      await button('Next capture').tap()
      await expect(app.getByText('empty.png')).toExist()
      await expect(button('Export')).toHaveCount(0)
      await button('Previous capture').tap()
      await expect(button('Export')).toExist()
      await expect(app.getByText('stale')).toExist()
      await expect(app.getByText('demo.gallery.ts')).toHaveCount(0)
      await expect(app.getByText('pay.mp4')).toHaveCount(0)
      await waitFor(button('Retry'), 'unavailable clip')
      videoAvailable = true
      await button('Retry').tap()
      await button('Play').tap()
      await waitFor(button('Pause'), 'video playback after retry')
      await button('Pause').tap()
      await expect(button('Retry')).toHaveCount(0)
      await expect(app.getByRole('slider', { name: 'Seek in seconds' })).toExist()
      // Both jumps are longer than the two-second fixture. Go to the end and back.
      await button('Forward 5 seconds').tap()
      await app.clock.settle()
      await button('Back 5 seconds').tap()
      await app.clock.settle()
      await button('Play').tap()
      await waitFor(button('Pause'), 'video playback after seeking')
      await button('Pause').tap()
      await button('Mute').tap()
      await app.clock.settle()
      await button('Mute').tap()
      await app.clock.settle()
      await button('Back to gallery').tap()
      await button('All captures').tap()
      await button('Home').tap()
      await app.getByRole('textbox', { name: 'Search captures' }).fill('home')
      await waitFor(button('Clear search'), 'filtered home')
      await button('Home view').tap()
      await expect(app.getByText('home.png')).toHaveCount(0)
      await button('Capture details').tap()
      await expect(app.getByText('home.png')).toExist()
      await expect(app.getByText('home.capture')).toExist()
      await expect(app.getByText('demo.gallery.ts')).toExist()
      await button('Capture details').tap()
      await expect(app.getByText('home.png')).toHaveCount(0)
      await button('Export').tap()
      await waitFor(app.getByText('Unable to export media.'), 'export failure')
      expect(exported).toBe(true)
      project = 'Second project'
      await button('Reload').tap()
      await waitFor(app.getByText('Second project'), 'replacement catalog')
      await expect(button('Clear search')).toHaveCount(0)
      await expect(button('Back to gallery')).toHaveCount(0)
      await expect(button('Empty basket')).toExist()
      await button('Home').tap()
      await button('Home view').tap()
      entries = [missing, missing]
      await button('Reload').tap()
      await waitFor(
        app.getByText('Invalid catalog. Restart onyxia-gallery serve and reload.'),
        'duplicate capture error',
      )

      await expect(button('Back to gallery')).toExist()
      await button('Capture details').tap()
      await expect(app.getByText('home.png')).toExist()
      entries = [missing]
      await button('Reload').tap()
      await waitFor(button('Empty basket'), 'updated captures after selected group disappears')
      await expect(button('Back to gallery')).toHaveCount(0)
      entries = [missing, { ...missing, id: 'second.empty', output: 'second.png' }]
      await button('Reload').tap()
      await waitFor(button('Empty basket, second.empty'), 'repeated capture titles')
      await expect(button('Empty basket, empty')).toExist()
      await expect(app.getByText('second.empty')).toExist()
      entries = []
      await button('Reload').tap()
      await waitFor(app.getByText('No captures in this catalog.'), 'empty catalog')
    } finally {
      await server.stop(true)
    }
  },
  { targets: ['macos'] },
)

test(
  'Gallery reload checks the inspector capture against edits made while serving',
  async () => {
    const cwd = await mkdtemp(resolve('.one/gallery-'))

    try {
      const recipe = resolve('scripts/inspector.gallery.ts')
      const output = resolve(cwd, 'artifacts/gallery/web/light/inspector.form.png')

      await Bun.write(resolve(cwd, 'package.json'), '{"name":"Studio"}')
      await Bun.write(
        resolve(cwd, 'scripts/gallery.ts'),
        'export { default } from ' + JSON.stringify(recipe),
      )

      await Bun.write(output, Bun.file('../sandbox/public/video/poster.png'))

      const now = Date.now() / 1000

      await utimes(output, now, now + 5)

      const server = Bun.spawn(['bun', resolve('gallery/cli.web.js'), 'serve', 'inspector.form'], {
        cwd,
        stdout: 'pipe',
        stderr: 'inherit',
      })

      try {
        const started = await server.stdout.getReader().read()

        expect(new TextDecoder().decode(started.value).includes('Serving')).toBe(true)

        const app = await open('/')
        const button = (name: string) => app.getByRole('button', { name })
        const search = app.getByRole('textbox', { name: 'Search captures' })

        await button('Open Gallery').tap()
        await waitFor(button('Report settings'), 'inspector recipe')
        await search.fill('ready')
        await expect(button('Report settings')).toExist()
        await button('Clear search').tap()

        // Use distinct timestamps even on filesystems with coarse modification times.
        const source = resolve(cwd, 'sandbox/routes/review.tsx')

        await Bun.write(source, 'export default function Review(){ return null }')
        await utimes(source, now, now + 10)
        await button('Reload').tap()
        await waitFor(app.getByText('stale'), 'source edit')
        await utimes(output, now, now + 20)
        await search.fill('ready')
        await waitFor(app.getByText('No matching captures.'), 'stale screenshot excluded')
        await button('Reload').tap()
        await waitFor(button('Report settings'), 'recaptured image')
      } finally {
        server.kill()
        await server.exited
      }
    } finally {
      await rm(cwd, { recursive: true, force: true })
    }
  },
  { targets: ['macos'] },
)
