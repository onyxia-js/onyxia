import { fileURLToPath } from 'node:url'
import type { BunPlugin } from 'bun'

/**
 * Use tweak defaults in production builds and keep live tweaks in development.
 *
 * @featured
 */
export function productionTweaks(): BunPlugin {
  return { name: 'onyxia-production-tweaks', setup: setupTweaks }
}

const setupTweaks: BunPlugin['setup'] = (build) => {
  const runtime = JSON.stringify(
    fileURLToPath(new URL('../index.js', import.meta.url)),
  )

  const namespace = 'onyxia-production-tweaks'

  build.onResolve({ filter: /^onyxia\/tweaks$/ }, () => ({
    path: 'tweaks',
    namespace,
  }))

  build.onLoad({ filter: /^tweaks$/, namespace }, () => ({
    loader: 'js',
    contents: `
      import { useTweak as useLiveTweak } from ${runtime};
      export { createTweakStore, TweakProvider } from ${runtime};
      export const useTweak = process.env.NODE_ENV === 'production'
        ? function useTweak(value) { return value; }
        : useLiveTweak;
    `,
  }))
}
