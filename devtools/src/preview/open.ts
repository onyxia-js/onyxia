import { spawn } from 'node:child_process'
import {
  closeSync,
  existsSync,
  linkSync,
  mkdirSync,
  openSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'

import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import type { generateCatalog } from './catalog.js'

type Catalog = ReturnType<typeof generateCatalog>

export function resolveTarget(catalog: Catalog, args: string[]) {
  const [file, flag, name] = args as [string?, string?, string?]

  if (!file || (args.length !== 1 && (flag !== '--export' || !name || args.length !== 3))) {
    throw Error('Usage: onyxia-preview open FILE.preview.tsx [--export Name]')
  }

  const path = resolve(file)
  const source = [...catalog.sources].find(([, p]) => p === path)?.[0]
  const names = source && catalog.targets.get(source)

  if (!source || !names) {
    throw Error('No previews found for ' + file + '. Check preview globs and named exports.')
  }

  if (name && !names.includes(name)) {
    throw Error('Unknown export ' + name + '. Available: ' + names.join(', '))
  }

  const group = source.replace(/\.preview\.tsx$/, '')

  return { source, group, names, selected: name }
}

// Publish the endpoint only to this user, scoped to the physical app directory.
function location() {
  const dir = resolve(
    tmpdir(),
    'onyxia-preview-' + (process.getuid?.() ?? 'local'),
    Bun.hash(process.cwd()).toString(16),
  )

  const parent = resolve(dir, '..')

  mkdirSync(parent, { recursive: true, mode: 0o700 })

  const stat = statSync(parent)

  if (process.getuid && (stat.uid !== process.getuid() || stat.mode & 0o077)) {
    throw Error('Insecure preview directory')
  }

  return dir
}

function session() {
  const path = location()

  if (!existsSync(path)) {
    return
  }

  const value = JSON.parse(readFileSync(path, 'utf8'))

  if (
    value.root !== process.cwd() ||
    !/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9-]+$/.test(value.endpoint)
  ) {
    throw Error('Invalid preview session')
  }

  try {
    process.kill(value.pid, 0)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ESRCH') {
      throw e
    }

    unlinkSync(path)
    return
  }

  return value.endpoint as string
}

export function publish(endpoint: string) {
  if (session()) {
    throw Error('A preview host is already running in this app')
  }

  const path = location()
  const tmp = path + '.' + process.pid

  writeFileSync(tmp, JSON.stringify({ root: process.cwd(), pid: process.pid, endpoint }), {
    mode: 0o600,
  })

  try {
    linkSync(tmp, path)
  } finally {
    unlinkSync(tmp)
  }

  return () => unlinkSync(path)
}

export async function stopPreview() {
  const endpoint = session()

  if (!endpoint) {
    return
  }

  await fetch(endpoint + '?stop', { method: 'POST' })
  for (let i = 0; i < 100; i++) {
    await Bun.sleep(50)
    if (session() !== endpoint) {
      return
    }
  }

  throw Error('Preview host did not stop')
}

export async function openPreview(args: string[]) {
  let endpoint = session()

  if (!endpoint) {
    const log = location() + '.log'
    const fd = openSync(log, 'w', 0o600)
    const host = spawn(process.execPath, [process.argv[1], 'serve'], {
      detached: true,
      stdio: ['ignore', fd, fd],
    })

    closeSync(fd)
    host.unref()
    for (let attempt = 0; attempt < 200 && !endpoint; attempt++) {
      await Bun.sleep(100)
      endpoint = session()
      if (host.exitCode !== null && !endpoint) {
        break
      }
    }

    if (!endpoint) {
      throw Error('Preview host failed to start. See ' + log)
    }
  }

  const response = await fetch(endpoint + '?open', {
    method: 'POST',
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(95000),
  })

  const message = await response.text()

  if (!response.ok) {
    throw Error(message)
  }

  console.log(message)
}

export function requests(generate: () => Catalog, address: string) {
  let seen = 0
  let current: (ReturnType<typeof resolveTarget> & { id: string }) | undefined
  let finish: ((error?: string) => void) | undefined

  return async (url: URL, req: Request) => {
    if (url.searchParams.has('open')) {
      let target

      try {
        target = resolveTarget(generate(), (await req.json()) as string[])
      } catch (error) {
        return new Response(String(error), { status: 400 })
      }

      finish?.('Superseded by another open request')

      const request = { ...target, id: crypto.randomUUID() }

      current = request
      return new Promise<Response>((resolve) => {
        const timer = setTimeout(
          () => finish?.('Timed out mounting ' + request.source + ' at ' + address),
          90000,
        )

        // Allow a previously connected tab a poll cycle to pick up the request.
        // A freshly closed tab must not leave the next open waiting for a minute.
        const handoff = setTimeout(
          () => {
            if (current !== request || seen > issued) {
              return
            }

            launch()
          },
          Date.now() - seen > 4000 ? 0 : 1700,
        )

        const issued = Date.now()

        finish = (error) => {
          clearTimeout(handoff)
          clearTimeout(timer)
          finish = undefined
          resolve(
            new Response(error || 'Opened ' + request.source + ' at ' + address, {
              status: error ? 500 : 200,
            }),
          )
        }

        function launch() {
          const command =
            process.platform === 'darwin'
              ? ['open']
              : process.platform === 'win32'
                ? ['rundll32', 'url.dll,FileProtocolHandler']
                : ['xdg-open']

          try {
            const browser = Bun.spawn([...command, address], { stdout: 'ignore', stderr: 'ignore' })

            browser.exited.then((code) => {
              if (code && current === request) {
                finish?.('Open ' + address + ' in a browser')
              }
            })
          } catch {
            finish?.('Open ' + address + ' in a browser')
          }
        }
      })
    }

    if (url.searchParams.has('target')) {
      seen = Date.now()
      return Response.json(current ?? null)
    }

    if (url.searchParams.get('mounted') === current?.id) {
      const error = await req.text()

      if (url.searchParams.get('mounted') === current?.id) {
        finish?.(error)
      }

      return new Response(null, { status: 204 })
    }

    return new Response(null, { status: 404 })
  }
}
