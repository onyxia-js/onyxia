import { devtoolsPlugin } from '@onyxia-js/devtools'
import { irohViewPlugin, irohWasmPlugin } from './iroh-wasm-plugin.ts'

// The sandbox uses link:.., so One otherwise sees a source outside node_modules
// and omits its Kotlin dispatch from the APK. Keep both paths identical.
const lottieSource = 'node_modules/onyxia/dist/lottie/native/android/OnyxiaAnimation.kt'
const lottiePlugin: Bun.BunPlugin = {
  name: 'linked-lottie',
  setup(build) {
    build.onResolve({ filter: /\/OnyxiaAnimation\.kt$/ }, () => ({
      path: `${import.meta.dir}/${lottieSource}`,
    }))
  },
}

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
        root: import.meta.dir,
        modules: [
          '@onyxia-js/devtools/preview',
          '@onyxia-js/devtools/workspace',
          '@onyxia-js/devtools/styles',
        ],
      }),
      lottiePlugin,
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
      sources: [lottieSource],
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
