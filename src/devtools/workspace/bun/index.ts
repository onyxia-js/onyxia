import type { BunPlugin } from 'bun'
import { fileURLToPath } from 'node:url'

/** Use the supplied default for every tweak in a production Bun build. */
export function productionTweaks(): BunPlugin {
  const runtime = fileURLToPath(
    new URL('../../../tweaks/index.js', import.meta.url),
  )

  return {
    name: 'onyxia-production-tweaks',
    setup(build) {
      build.onResolve({ filter: /^onyxia\/tweaks$/ }, () => ({
        path: 'tweaks',
        namespace: 'onyxia-production-tweaks',
      }))

      build.onLoad(
        { filter: /^tweaks$/, namespace: 'onyxia-production-tweaks' },
        () => ({
          loader: 'js',
          contents: `
          export { createTweakStore, TweakProvider } from ${JSON.stringify(runtime)};
          export function useTweak(value) { return value; }
        `,
        }),
      )
    },
  }
}
