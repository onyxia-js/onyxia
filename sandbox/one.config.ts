import { devtoolsPlugin } from 'onyxia/devtools'
import { irohWasmPlugin } from './iroh-wasm-plugin.ts'

export default {
  bun: {
    plugins: [
      devtoolsPlugin({
        modules: ['onyxia/devtools/workspace', 'onyxia/devtools/styles'],
      }),
      irohWasmPlugin,
    ],
  },

  app: {
    name: 'sandbox',
    meta: { onyxiaFilesNamespace: 'dev.onyxia.sandbox' },
  },
  web: { defaultRenderMode: 'ssg' },
  native: {
    app: {
      scheme: 'onyxia-sandbox',
      ios: { diagnostics: true },
      android: { applicationId: 'dev.onyxia.sandbox' },
    },
  },
}
