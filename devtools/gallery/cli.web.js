#!/usr/bin/env bun
import { join, resolve } from 'node:path'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { parseArgs } from 'node:util'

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
    json: { type: 'boolean' },
  },
})

if (
  !['web', 'ios', 'android', 'macos', 'linux'].includes(values.platform) ||
  !['light', 'dark'].includes(values.appearance)
) {
  throw Error('Expected web, ios, android, macos or linux and light or dark')
}

if (!['list', 'serve'].includes(action)) {
  throw Error('Use list or serve')
}

const root = process.cwd()
const output = join('artifacts/gallery', values.platform, values.appearance)
const local = process.env.ONYXIA_GALLERY

// An unreleased checkout must resolve identically in the catalog and all app-owned recipes.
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
  const { gallery } = await import(local ? resolve(local) : Bun.resolveSync('onyxia/gallery', root))

  const { name: project } = await Bun.file('package.json').json()
  const entries = new Map()
  const seen = new Set()
  const sources = [
    ...new Bun.Glob('{src,scripts,routes}/**/{gallery,*.gallery}.{ts,js}').scanSync(),
  ].sort()

  for (const source of sources) {
    for (const item of (await import(resolve(source))).default) {
      const { group, id, ...recipe } = item
      const [entry] = gallery(group, { [id.slice(group.length + 1)]: recipe })

      if (entry.id !== id || seen.has(id)) {
        throw Error('Invalid or duplicate gallery ID ' + id)
      }

      seen.add(id)
      if (!values.group || values.group === group) {
        entries.set(id, {
          ...entry,
          source,
          platform: values.platform,
          appearance: values.appearance,
        })
      }
    }
  }

  if (!entries.size || (id && !entries.has(id))) {
    throw Error('No matching gallery entries')
  }

  const selected = id ? [entries.get(id)] : [...entries.values()]
  const media = (e) => e.id + (e.kind === 'video' ? '.mp4' : '.png')
  const path = (e) => join(output, media(e))
  const inputs = [
    new Bun.Glob('{src,scripts,routes,components}/**/*.{ts,tsx,js,css}'),
    new Bun.Glob('sandbox/{routes,components}/**/*.{ts,tsx,js,css}'),
    new Bun.Glob('sandbox/*.{ts,tsx,js,css}'),
  ]

  async function modified(path) {
    try {
      const file = await stat(path)

      return file.isFile() ? file.mtimeMs : undefined
    } catch (error) {
      // An editor may replace a file between discovery and stat.
      if (error.code !== 'ENOENT') {
        throw error
      }
    }
  }

  async function catalog() {
    // Reload checks the current source tree, including files added since startup.
    const files = inputs.flatMap((glob) => [...glob.scanSync()])
    const times = await Promise.all(files.map(modified))
    const newest = times.reduce((latest, time) => Math.max(latest, time ?? 0), 0)

    return Promise.all(
      selected.map(async (e) => {
        const updated = await modified(path(e))

        return {
          ...e,
          output: path(e),
          media: updated !== undefined ? media(e) : undefined,
          updated: updated ?? 0,
          status: updated === undefined ? 'missing' : updated < newest ? 'stale' : 'ready',
        }
      }),
    )
  }

  if (action === 'serve') {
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

        if (request.method !== 'GET') {
          return new Response(null, { status: 405 })
        }

        if (url.pathname === '/') {
          return Response.json(
            { project, entries: await catalog() },
            { headers: { 'Cache-Control': 'no-store' } },
          )
        }

        const entry = selected.find((e) => '/' + media(e) === url.pathname)

        if (entry) {
          const file = Bun.file(path(entry))

          if (await file.exists()) {
            return new Response(file, { headers: { 'Cache-Control': 'no-store' } })
          }
        }

        return new Response(null, { status: 404 })
      },
    })

    console.log('Open Gallery in DevTools. Serving ' + output)
  } else {
    console.log(JSON.stringify(await catalog(), null, values.json ? 0 : 2))
  }
}
