import { fileURLToPath } from 'node:url'
import type { DevtoolsModule } from '../index.js'

export const setupTweaks: NonNullable<DevtoolsModule['setup']> = (build) => {
  const runtime = JSON.stringify(
    fileURLToPath(new URL('../../tweaks/index.js', import.meta.url)),
  )

  const namespace = 'onyxia-workspace-tweaks'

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
