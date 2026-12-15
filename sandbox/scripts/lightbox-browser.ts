import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'

// Keep One's web gesture adapter on the app's React instance in this isolated fixture.
const root = resolve(import.meta.dir, '../..')
const output = await mkdtemp(resolve(tmpdir(), 'onyxia-lightbox-'))
const oneSource = process.env.ONE_SOURCE_ROOT
const result = await Bun.build({
  entrypoints: [resolve(root, 'sandbox/browser-tests/lightbox-fixture.web.jsx')],
  outdir: output,
  target: 'browser',
  jsx: { runtime: 'automatic', importSource: 'one' },
  define: {
    'process.env.ONE_APP': 'undefined',
    'process.env.ONE_PLATFORM': '"web"',
    'process.env.ONE_STYLE_MEDIA': 'undefined',
    'process.env.VITE_NATIVE': 'undefined',
  },
  loader: { '.wasm': 'file' },
  plugins: [{
    name: 'one-fixture',
    setup(build) {
      build.onResolve({ filter: /^\.\/media-image$/ }, ({ resolveDir }) => ({
        path: resolve(resolveDir, 'media-image.web.tsx'),
      }))
      build.onResolve({ filter: /^one\/jsx-runtime$/ }, () => ({
        path: resolve(root, 'node_modules/one/dist-lib/packages/one/src/platform/web/jsx-runtime.js'),
      }))
      build.onResolve({ filter: /^one\/jsx-dev-runtime$/ }, () => ({
        path: resolve(root, 'node_modules/one/dist-lib/packages/one/src/platform/web/jsx-dev-runtime.js'),
      }))
      build.onResolve({ filter: /^one\/values$/ }, () => ({
        path: require.resolve('one/values', { paths: [root] }),
      }))
      if (oneSource) {
        build.onResolve({ filter: /^one\/gestures$/ }, () => ({
          path: resolve(oneSource, 'source/packages/one-v3/src/platform/gestures.web.ts'),
        }))
        build.onResolve({ filter: /^@one\/runtime\// }, ({ path }) => ({
          path: resolve(oneSource, 'source/packages/one-runtime/src', `${path.slice('@one/runtime/'.length)}.ts`),
        }))
      }
      build.onResolve({ filter: /^react(?:\/.*)?$/ }, ({ path }) => ({
        path: require.resolve(path, { paths: [root] }),
      }))
      build.onResolve({ filter: /\.wasm\?url$/ }, ({ path, resolveDir }) => ({
        path: oneSource && path.endsWith('gestures.wasm?url')
          ? resolve(root, 'node_modules/one/dist-lib/packages/one/src/platform/web/gestures.wasm')
          : resolve(resolveDir, path.slice(0, -4)),
      }))
    },
  }],
})
if (!result.success) throw new AggregateError(result.logs, 'Lightbox fixture failed to build')
const html = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/lightbox-fixture.web.css"></head><body><div id="root"></div><script type="module" src="/lightbox-fixture.web.js"></script></body></html>'
Bun.serve({
  port: 44012,
  fetch(request) {
    const path = new URL(request.url).pathname
    if (path === '/lightbox' || path === '/') return new Response(html, { headers: { 'content-type': 'text/html' } })
    if (path === '/fixture.webm') return new Response(Bun.file(resolve(root, 'sandbox/public/video/clip.webm')))
    const asset = resolve(output, `.${path}`)
    if (dirname(asset) !== output) return new Response('Not found', { status: 404 })
    return new Response(Bun.file(asset))
  },
})
console.log('http://127.0.0.1:44012/lightbox')
