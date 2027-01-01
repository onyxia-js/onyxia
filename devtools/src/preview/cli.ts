#!/usr/bin/env bun
import { copyFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { devtoolsPlugin } from '../index.js'

const usage = `onyxia-preview                              Open the macOS preview window
onyxia-preview --test <file> [One options]  Run a preview test headlessly by default`

const [mode, file, ...testArgs] = process.argv.slice(2)
const test = mode === '--test'

if (mode === '--help' || mode === '-h') {
  console.log(usage)
  process.exit(0)
}

// Only a bare invocation should start a desktop window.
if (mode !== undefined && (!test || !file || file.startsWith('-'))) {
  console.error(usage)
  process.exit(1)
}

const root = process.cwd()
const config = (await import(pathToFileURL(resolve(root, 'one.config.ts')).href)).default
const generate = config.bun?.plugins?.find(
  (p: ReturnType<typeof devtoolsPlugin>) => p.previewCatalog,
)?.previewCatalog as ReturnType<typeof devtoolsPlugin>['previewCatalog']

if (!generate) {
  throw Error('Add @onyxia-js/devtools/preview to devtoolsPlugin modules in one.config.ts')
}

const dir = mkdtempSync(resolve(root, '.onyxia-preview-'))
const write = (path: string, data: string) => writeFileSync(resolve(dir, path), data)

try {
  mkdirSync(resolve(dir, 'routes'))

  let catalog = generate()

  write('catalog.js', catalog.contents)
  write(
    'catalog.d.ts',
    `import type {ComponentProps} from 'react'
 import type {PreviewWindow} from '@onyxia-js/devtools/preview/window'
 type Props=ComponentProps<typeof PreviewWindow>
 export declare const Setup:Props['Setup']
 export declare const previews:Props['previews']`,
  )

  const token = crypto.randomUUID()
  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(req) {
      const url = new URL(req.url)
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
    'App.tsx',
    `import {PreviewWindow} from '@onyxia-js/devtools/preview/window'
 import {Setup,previews} from './catalog.js'
 export default function App({onKeepOnTopChange}:{onKeepOnTopChange?:(pinned:boolean)=>void}){return <PreviewWindow onKeepOnTopChange={onKeepOnTopChange} Setup={Setup} previews={previews} endpoint="http://127.0.0.1:${server.port}/${token}"/>}`,
  )

  write(
    'routes/_layout.web.tsx',
    `import {Head,Slot} from 'one'
 export default function Layout(){
   return <><Head><style>{'body { margin: 0; }'}</style></Head><Slot /></>
 }`,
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

  write(
    'one.config.ts',
    `import config from '../one.config'
 import {previewPlugins} from '@onyxia-js/devtools'
 export default {bun:{...config.bun,plugins:previewPlugins(config.bun.plugins)},app:{name:'Component Previews'}}`,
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
    test ? ['one', 'test', ...testArgs] : ['one', 'dev', '--target', 'macos', '--port', '0'],
    { cwd: dir, stdout: 'inherit', stderr: 'inherit' },
  )

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => child.kill())
  }

  const timer = setInterval(() => {
    try {
      const next = generate()

      if (next.contents !== catalog.contents) {
        write('catalog.js', next.contents)
        catalog = next
      }
    } catch (error) {
      console.error(error)
    }
  }, 1200)

  process.exitCode = await child.exited
  clearInterval(timer)
  server.stop(true)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
