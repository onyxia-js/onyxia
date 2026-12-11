import { readFileSync } from 'node:fs'
import type { BunPlugin } from 'bun'
import { stripMetadata } from 'onyxia/app-commands/bun/strip-metadata.js'

/**
 * Strip static, descriptive app command and effect metadata in production bundles.
 *
 * @featured
 */
export function productionAppCommands(): BunPlugin {
  return {
    name: 'onyxia-production-app-commands',
    setup(build) {
      const mode = build.config.define?.['process.env.NODE_ENV']

      if (
        mode === undefined
          ? process.env.NODE_ENV !== 'production'
          : mode !== '"production"' && mode !== "'production'"
      ) {
        return
      }

      build.onLoad(
        { filter: /\.(?:[cm]?[jt]s|[jt]sx)$/ },
        ({ path, loader }) => {
          const source = readFileSync(path, 'utf8')
          const contents = stripMetadata(path, source)

          if (contents !== undefined) {
            return { contents, loader }
          }
        },
      )
    },
  }
}
