#!/usr/bin/env bun
import { copyFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { devtoolsPlugin } from '../index.js'
import { stopPreview, openPreview, publish, requests, resolveTarget } from './open.js'

const usage = `onyxia-preview                              Open the macOS preview window
onyxia-preview open <file> [--export Name]  Open browser mockups
onyxia-preview serve                        Run a foreground browser host
onyxia-preview stop                         Stop the browser host
onyxia-preview --test <file> [One options]  Run a preview test headlessly by default`

const [command, ...args] = process.argv.slice(2)
const [file, ...testArgs] = args
const test = command === '--test'
const web = command === 'serve'

if (command === '--help' || command === '-h') {
  console.log(usage)
  process.exit(0)
}

// Only a bare invocation should start a desktop window.
if (
  command !== undefined &&
  !((test || command === 'open') && file && !file.startsWith('-')) &&
  !((web || command === 'stop') && !args.length)
) {
  console.error(usage)
  process.exit(1)
}

if (command === 'stop') {
  await stopPreview()
  process.exit(0)
}

const root = process.cwd()
const config = (await import(pathToFileURL(resolve(root, 'one.config.ts')).href)).default
const generate = config.bun?.plugins?.find(
  (p: ReturnType<typeof devtoolsPlugin>) => p.previewCatalog,
)?.previewCatalog as ReturnType<typeof devtoolsPlugin>['previewCatalog']

if (!generate) {
  throw Error('Add @onyxia-js/devtools/preview to devtoolsPlugin modules in one.config.ts')
}

if (command === 'open') {
  resolveTarget(generate(), args)
  await openPreview(args)
  process.exit(0)
}

let cleanup: (() => void) | undefined
const dir = mkdtempSync(resolve(root, '.onyxia-preview-'))
const write = (path: string, data: string) => writeFileSync(resolve(dir, path), data)

try {
  mkdirSync(resolve(dir, 'routes'))

  let catalog = generate()
  const refresh = () => {
    const next = generate()

    if (next.contents !== catalog.contents) {
      write('catalog.js', next.contents)
      catalog = next
    }

    return catalog
  }

  write('catalog.js', catalog.contents)
  write(
    'catalog.d.ts',
    `import type {ComponentProps} from 'react'
 import type {PreviewWindow} from '@onyxia-js/devtools/preview/window'
 type Props=ComponentProps<typeof PreviewWindow>
 export declare const Setup:Props['Setup']
 export declare const previews:Props['previews']`,
  )

  let address = ''
  let handle: ReturnType<typeof requests> | undefined
  const token = crypto.randomUUID()
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    idleTimeout: 120,
    async fetch(req) {
      const url = new URL(req.url)

      if (web && handle && req.method === 'POST') {
        if (
          url.pathname === '/review' &&
          url.searchParams.size === 1 &&
          req.headers.get('Origin') === new URL(address).origin &&
          (url.searchParams.has('target') || url.searchParams.has('mounted'))
        ) {
          const response = await handle(url, req)

          response.headers.set('Access-Control-Allow-Origin', new URL(address).origin)
          return response
        }

        if (url.pathname === '/' + token && !req.headers.has('Origin')) {
          if (url.searchParams.has('stop')) {
            setTimeout(() => child.kill(), 50)
            return new Response('Stopping')
          }

          return handle(url, req)
        }
      }

      if (web) {
        return new Response(null, { status: 404 })
      }

      const source = url.searchParams.get('source')

      if (req.method !== 'POST' || url.pathname !== '/' + token) {
        return new Response(null, { status: 404 })
      }

      if (url.searchParams.has('reload')) {
        catalog = generate()
        write('catalog.js', catalog.contents + 'export const revision=' + Date.now())
        return new Response('ok')
      }

      const path = source && catalog.sources.get(source)

      if (!path) {
        return new Response(null, { status: 404 })
      }

      // Browser tests can reach this host even when their windows are headless.
      if (test) {
        return new Response(null, { status: 403 })
      }

      const status = await Bun.spawn(['open', '-t', path]).exited

      return new Response(null, { status: status === 0 ? 204 : 500 })
    },
  })

  server.unref()
  write(
    'routes/_layout.web.tsx',
    `import {Head,Slot} from 'one'
 export default function Layout(){
   return <><Head><style>{'body { margin: 0; }'}</style></Head><Slot /></>
 }`,
  )

  if (web) {
    write(
      'routes/index+spa.tsx',
      `import { Review } from ${JSON.stringify(resolve(import.meta.dir, 'Review.web.js'))}
    const load=()=>import('../catalog.js')
    export default function Mockups(){return <Review load={load} endpoint="http://127.0.0.1:${server.port}/review"/>}`,
    )
  } else {
    write(
      'App.tsx',
      `import {PreviewWindow} from '@onyxia-js/devtools/preview/window'
 import {Setup,previews} from './catalog.js'
 export default function App({onKeepOnTopChange}:{onKeepOnTopChange?:(pinned:boolean)=>void}){return <PreviewWindow onKeepOnTopChange={onKeepOnTopChange} Setup={Setup} previews={previews} endpoint="http://127.0.0.1:${server.port}/${token}"/>}`,
    )

    write('routes/index.tsx', "export {default} from '../App'")
    write(
      'routes/index.macos.tsx',
      `import {useWindow} from 'one/desktop'
 import App from '../App'
 export default function DesktopPreview(){
   const {setLevel}=useWindow()
   return <App onKeepOnTopChange={pinned=>setLevel(pinned?'floating':'normal')}/>
 }`,
    )

    write(
      'routes/_desktop.ts',
      `import {defineDesktop} from 'one/desktop'
 export default defineDesktop({lastWindowClosed:'quit',windows:{main:{route:'/',title:'Component Previews',size:[1160,760],minSize:[840,480],restore:false}}})`,
    )
  }

  write(
    'one.config.ts',
    `import config from '../one.config'
 import {previewPlugins} from '@onyxia-js/devtools'
 export default {bun:{...config.bun,plugins:previewPlugins(config.bun.plugins, ${JSON.stringify(root)})},app:{name:'Component Previews'}}`,
  )

  if (test) {
    mkdirSync(resolve(dir, 'tests'))
    copyFileSync(resolve(root, file), resolve(dir, 'tests/window.one.test.ts'))

    // Build inside this invocation so the window connects to the same catalog server.
    const macOS = testArgs.some((arg, i) => arg === '--target' && testArgs[i + 1] === 'macos')

    if (macOS && !testArgs.includes('--app')) {
      for (const command of ['check', 'build']) {
        const child = Bun.spawn(['one', command, '--target', 'macos'], {
          cwd: dir,
          stdout: 'inherit',
          stderr: 'inherit',
        })

        if ((await child.exited) !== 0) {
          throw Error(`Component preview ${command} failed`)
        }
      }

      testArgs.push('--app', '.one/native/macos/Component Previews.app')
    }
  }

  const child = Bun.spawn(
    test
      ? ['one', 'test', ...testArgs]
      : ['one', 'dev', ...(web ? [] : ['--target', 'macos']), '--port', '0'],
    { cwd: dir, stdout: web ? 'pipe' : 'inherit', stderr: 'inherit' },
  )

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => child.kill())
  }

  if (web && child.stdout) {
    // One chooses a free port. Publish only once the browser origin is known.
    const readOutput = async () => {
      let output = ''

      for await (const chunk of child.stdout as ReadableStream<Uint8Array>) {
        const line = new TextDecoder().decode(chunk)

        process.stdout.write(line)
        if (handle) {
          continue
        }

        output = (output + line).slice(-2048)

        const match = output.match(/http:\/\/127[.]0[.]0[.]1:\d+\//)

        if (!match) {
          continue
        }

        address = match[0]
        handle = requests(refresh, address)
        cleanup = publish('http://127.0.0.1:' + server.port + '/' + token)
      }
    }

    void readOutput().catch((error) => {
      console.error(error)
      child.kill()
    })
  }

  const timer = setInterval(() => {
    try {
      refresh()
    } catch (error) {
      console.error(error)
    }
  }, 1200)

  process.exitCode = await child.exited
  clearInterval(timer)
  server.stop(true)
} finally {
  rmSync(dir, { recursive: true, force: true })
  cleanup?.()
}
