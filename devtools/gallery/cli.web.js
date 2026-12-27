#!/usr/bin/env bun
import { join, resolve } from 'node:path'
import { mkdir, mkdtemp, rename, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { parseArgs } from 'node:util'
import { replay } from './driver.web.js'

const {
  positionals: [action, id],
  values,
} = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    group: { type: 'string' },
    appearance: { type: 'string', default: 'light' },
    platform: { type: 'string', default: 'web' },
    all: { type: 'boolean' },
    json: { type: 'boolean' },
  },
})

if (values.platform !== 'web' || !['light', 'dark'].includes(values.appearance)) {
  throw Error('Expected web and light or dark')
}

if (!['list', 'check', 'capture', 'serve'].includes(action)) {
  throw Error('Use list, check, capture or serve')
}

const root = process.cwd()
const output = resolve('artifacts/gallery/web', values.appearance)
const local = process.env.ONYXIA_GALLERY

// An unreleased checkout must resolve identically in the runner and all app-owned recipes.
if (local && !process.env.ONYXIA_GALLERY_RESOLVED) {
  const folder = await mkdtemp(join(tmpdir(), 'gallery-'))

  try {
    const tsconfig = join(folder, 'tsconfig.json')

    await Bun.write(
      tsconfig,
      JSON.stringify({
        compilerOptions: {
          paths: {
            'onyxia/gallery': [resolve(local)],
            'onyxia/scenarios': [resolve(local, '../../scenarios/index.js')],
          },
        },
      }),
    )

    const child = Bun.spawn(
      [process.execPath, '--tsconfig-override=' + tsconfig, ...Bun.argv.slice(1)],
      {
        env: { ...process.env, ONYXIA_GALLERY_RESOLVED: '1' },
        stdout: 'inherit',
        stderr: 'inherit',
      },
    )

    process.on('SIGTERM', () => child.kill())
    process.on('SIGINT', () => child.kill())
    process.exitCode = await child.exited
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
} else {
  const { playGalleryEntry, gallery } = await import(
    local ? resolve(local) : Bun.resolveSync('onyxia/gallery', root)
  )

  const config = (await import(resolve('gallery.config.ts'))).default
  const entries = new Map()
  const sources = [...new Bun.Glob('{src,scripts,routes}/**/gallery.{ts,js}').scanSync()].sort()

  for (const source of sources) {
    for (const item of (await import(resolve(source))).default) {
      const { group, id, ...recipe } = item
      const [entry] = gallery(group, { [id.slice(group.length + 1)]: recipe })

      if (entry.id !== id || entries.has(id)) {
        throw Error('Invalid or duplicate gallery ID ' + id)
      }

      if (!values.group || values.group === group) {
        entries.set(id, { ...entry, source, appearance: values.appearance })
      }
    }
  }

  if (!entries.size || (id && !entries.has(id))) {
    throw Error('No matching gallery entries')
  }

  const selected = id ? [entries.get(id)] : [...entries.values()]
  const media = (e) => e.id + (e.kind === 'video' ? '.mp4' : '.png')
  const path = (e) => join(output, media(e))
  const newest = Math.max(
    ...(await Promise.all(
      [
        ...new Bun.Glob('{src,scripts,routes}/**/*.{ts,tsx,js,css}').scanSync(),
        'gallery.config.ts',
      ].map(async (f) => (await stat(f)).mtimeMs),
    )),
  )

  async function catalog() {
    return Promise.all(
      selected.map(async (e) => {
        const file = Bun.file(path(e))
        const error = await Bun.file(path(e) + '.error')
          .text()
          .catch(() => '')

        const exists = await file.exists()

        return {
          ...e,
          scenario: typeof e.scenario === 'object' ? e.scenario.id : e.scenario,
          media: exists ? media(e) : undefined,
          updated: exists ? file.lastModified : 0,
          error,
          status: error
            ? 'failed'
            : !exists
              ? 'missing'
              : file.lastModified < newest
                ? 'stale'
                : 'ready',
        }
      }),
    )
  }

  async function run(items, interactive = false) {
    const { chromium } = await import(Bun.resolveSync('playwright-core', root))
    const browser = await chromium.launch({ channel: 'chrome', headless: !interactive })
    const results = []

    try {
      await mkdir(output, { recursive: true })
      for (const entry of items) {
        const temp = await mkdtemp(join(output, '.run-'))
        const destination = path(entry)
        const save = !interactive && action !== 'check'

        try {
          const file = join(temp, media(entry))

          await replay(
            browser,
            entry,
            config,
            playGalleryEntry,
            temp,
            save ? file : undefined,
            interactive,
          )

          if (save) {
            await rename(file, destination)
            await rm(destination + '.error', { force: true })
          }

          results.push({ id: entry.id, ok: true })
        } catch (error) {
          const message = String(error).split('\n')[0]

          if (save) {
            await Bun.write(destination + '.error', message)
          }

          results.push({ id: entry.id, ok: false, error: message })
        } finally {
          await rm(temp, { recursive: true, force: true })
        }
      }
    } finally {
      await browser.close()
    }

    return results
  }

  if (action === 'serve') {
    let busy = false

    Bun.serve({
      hostname: '127.0.0.1',
      port: 47831,
      idleTimeout: 120,
      async fetch(request) {
        const url = new URL(request.url)

        if (
          request.headers.get('host') !== '127.0.0.1:47831' ||
          request.headers.has('origin') ||
          request.headers.has('sec-fetch-site')
        ) {
          return new Response(null, { status: 403 })
        }

        if (request.method === 'GET') {
          if (url.pathname === '/') {
            return Response.json({ project: config.project, entries: await catalog() })
          }

          const entry = selected.find((e) => '/' + media(e) === url.pathname)

          if (entry) {
            return new Response(Bun.file(path(entry)), { headers: { 'Cache-Control': 'no-store' } })
          }
        }

        if (
          request.method === 'POST' &&
          ['capture', 'open'].includes(request.headers.get('x-gallery'))
        ) {
          const items = selected.filter(
            (e) => url.pathname === '/all' || url.pathname === '/' + e.id,
          )

          const interactive = request.headers.get('x-gallery') === 'open'

          if (busy || !items.length || (interactive && items.length !== 1)) {
            return new Response(null, { status: 409 })
          }

          busy = true
          if (interactive) {
            void run(items, true)
              .then((results) => console.log(results))
              .catch(console.error)
              .finally(() => {
                busy = false
              })

            return new Response(null, { status: 202 })
          }

          try {
            return Response.json(await run(items))
          } finally {
            busy = false
          }
        }

        return new Response(null, { status: 404 })
      },
    })

    console.log('Open Gallery in DevTools. Serving ' + output)
  } else {
    if (action === 'capture' && !id && !values.all && !values.group) {
      throw Error('Specify a capture ID, --group or --all')
    }

    const results = action === 'list' ? await catalog() : await run(selected)

    console.log(JSON.stringify(results, null, values.json ? 0 : 2))
    if (results.some((result) => result.ok === false)) {
      process.exitCode = 1
    }
  }
}
