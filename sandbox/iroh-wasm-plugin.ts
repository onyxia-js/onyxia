import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const irohWasmPlugin: Bun.BunPlugin = {
  name: 'iroh-wasm',
  setup(build) {
    // The JS binding can be bundled on every One target. The caller awaits its
    // Wasm initialization before touching the binding's endpoint API.
    build.onLoad(
      { filter: /[/\\]@daviroo[/\\]iroh-web[/\\]dist[/\\]index\.js$/ },
      ({ path }) => ({
        loader: 'js',
        contents:
          readFileSync(path, 'utf8') +
          '\nexport { initializeIroh } from "../pkg/iroh_web_wasm.js";\n',
      }),
    )
    build.onLoad(
      { filter: /[/\\]@daviroo[/\\]iroh-web[/\\]pkg[/\\]iroh_web_wasm\.js$/ },
      ({ path }) => {
        const binary = join(dirname(path), 'iroh_web_wasm_bg.wasm')
        const base64 = readFileSync(binary, 'base64')
        return {
          loader: 'js',
          watchFiles: [binary],
          contents: `
            import * as bindings from './iroh_web_wasm_bg.js';
            let initialization;
            export function initializeIroh() {
              return initialization ??= initialize();
            }
            async function initialize() {
              const encoded = ${JSON.stringify(base64)};
              const bytes = typeof Buffer !== 'undefined'
                ? Buffer.from(encoded, 'base64')
                : Uint8Array.fromBase64
                  ? Uint8Array.fromBase64(encoded)
                  : Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
              const { instance } = await WebAssembly.instantiate(bytes, {
                './iroh_web_wasm_bg.js': bindings,
              });
              bindings.__wbg_set_wasm(instance.exports);
              instance.exports.__wbindgen_start();
            }
            export * from './iroh_web_wasm_bg.js';
          `,
        }
      },
    )
  },
}

// Bundle the same browser transport into a private WebView on mobile. The
// One native JavaScript runtime on iOS cannot instantiate this Wasm module.
export async function buildIrohPeerScript() {
  const entry = new URL('./components/iroh-webview-page.web.ts', import.meta.url)
  const bundle = await Bun.build({
    entrypoints: [decodeURIComponent(entry.pathname)],
    target: 'browser',
    format: 'iife',
    minify: true,
    plugins: [irohWasmPlugin],
  })
  if (!bundle.success)
    throw new AggregateError(
      bundle.logs,
      'Could not bundle Iroh for the native transport view.',
    )

  return bundle.outputs[0].text()
}

export async function irohViewPlugin(): Promise<Bun.BunPlugin> {
  const script = await buildIrohPeerScript()
  return {
    name: 'iroh-webview-page',
    setup(build) {
      build.onResolve({ filter: /^iroh-peer-script$/ }, () => ({
        path: 'iroh-peer-script',
        namespace: 'iroh-view',
      }))
      build.onLoad({ filter: /.*/, namespace: 'iroh-view' }, () => ({
        loader: 'js',
        contents: `export default ${JSON.stringify(script)};`,
      }))
    },
  }
}
