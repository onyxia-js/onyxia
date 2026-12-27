import type { BunPlugin } from 'bun'

/** Replace named boundaries with their original operations in production Bun builds. */
export function productionScenarios(): BunPlugin {
  const namespace = 'onyxia-production-scenarios'

  return {
    name: namespace,
    setup(build) {
      const mode = build.config.define?.['process.env.NODE_ENV']

      if (
        mode === undefined
          ? process.env.NODE_ENV !== 'production'
          : !['"production"', "'production'"].includes(mode)
      ) {
        return
      }

      // Missing exports make accidental development imports a build error.
      build.onResolve({ filter: /^onyxia\/scenarios(\/app-commands)?$/ }, ({ path }) => ({
        path,
        namespace,
      }))

      build.onLoad({ filter: /.*/, namespace }, ({ path }) => ({
        loader: 'js',
        contents:
          path === 'onyxia/scenarios'
            ? 'export function boundary(name, operation) { return operation }'
            : 'export {}',
      }))
    },
  }
}
