import { devtoolsPlugin } from 'onyxia/devtools'
import { irohViewPlugin, irohWasmPlugin } from './iroh-wasm-plugin.ts'

const relay = process.env.ONYXIA_IROH_RELAY_URL
const relayUrl = relay ? new URL(relay) : undefined
if (
  relayUrl &&
  (relayUrl.username || relayUrl.password || relayUrl.search || relayUrl.hash)
) {
  throw new Error(
    'Set ONYXIA_IROH_RELAY_URL to a public relay address without credentials.',
  )
}

export default {
  bun: {
    plugins: [
      devtoolsPlugin({
        modules: ['onyxia/devtools/workspace', 'onyxia/devtools/styles'],
      }),
      irohWasmPlugin,
      await irohViewPlugin(),
    ],
  },

  app: {
    name: 'sandbox',
    meta: {
      onyxiaFilesNamespace: 'dev.onyxia.sandbox',
      onyxiaIrohRelay: relayUrl?.href ?? '',
    },
  },
  web: { defaultRenderMode: 'ssg' },
  native: {
    androidModules: {
      dependencies: ['com.airbnb.android:lottie:6.7.1'],
    },
    app: {
      scheme: 'onyxia-sandbox',
      imagePicker: { camera: 'Scan file transfer invites.' },
      ios: { diagnostics: true },
      android: { applicationId: 'dev.onyxia.sandbox' },
    },
  },
}
