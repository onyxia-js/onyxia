export const irohWasmPlugin: Bun.BunPlugin = {
  name: 'iroh-web-wasm',
  setup(build) {
    // One emits Wasm as a URL. Initialize wasm-bindgen's exports before the binding loads.
    build.onLoad(
      { filter: /[/\\]@daviroo[/\\]iroh-web[/\\]pkg[/\\]iroh_web_wasm\.js$/ },
      () => ({
        loader: 'js',
        contents: `
        import url from './iroh_web_wasm_bg.wasm';
        import * as bindings from './iroh_web_wasm_bg.js';
        const response = await fetch(url);
        const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), {
          './iroh_web_wasm_bg.js': bindings,
        });
        bindings.__wbg_set_wasm(instance.exports);
        instance.exports.__wbindgen_start();
        export * from './iroh_web_wasm_bg.js';
      `,
      }),
    )
  },
}
