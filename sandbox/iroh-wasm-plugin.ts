import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const irohWasmPlugin: Bun.BunPlugin = {
  name: 'iroh-web-wasm',
  setup(build) {
    // One's dev server can't load Wasm imports. Keep the sandbox binding lazy
    // and initialize wasm-bindgen from a data URL in its browser-only chunk.
    build.onLoad(
      { filter: /[/\\]@daviroo[/\\]iroh-web[/\\]pkg[/\\]iroh_web_wasm\.js$/ },
      ({ path }) => {
        const binary = join(dirname(path), 'iroh_web_wasm_bg.wasm')
        const url =
          'data:application/wasm;base64,' + readFileSync(binary, 'base64')
        return {
          loader: 'js',
          watchFiles: [binary],
          contents: `
            import * as bindings from './iroh_web_wasm_bg.js';
            const response = await fetch(${JSON.stringify(url)});
            const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {
              './iroh_web_wasm_bg.js': bindings,
            });
            bindings.__wbg_set_wasm(instance.exports);
            instance.exports.__wbindgen_start();
            export * from './iroh_web_wasm_bg.js';
          `,
        }
      },
    )
  },
}
