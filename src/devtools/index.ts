import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { BunPlugin } from 'bun'

/** Configure DevTools contributions in a Bun or One build. */
export interface DevtoolsPluginOptions {
  /** Module specifiers, in tab order, resolved from the project root. */
  modules: readonly string[]
  /** Directory used to resolve module specifiers. Defaults to the working directory. */
  root?: string
}

/** A build-time contribution exported as `devtoolsModule` by a configured module. */
export interface DevtoolsModule {
  /** Absolute path or file URL of a module exporting a `devtoolsTabs` array. */
  tabs: string | URL
  /** Register synchronous Bun hooks for collecting data in the inspected app. */
  setup?(build: Parameters<BunPlugin['setup']>[0], root: string): void
}

/**
 * Resolve DevTools modules, register their build hooks, and supply their tabs to the workspace.
 *
 * @featured
 */
export function devtoolsPlugin({
  modules,
  root = process.cwd(),
}: DevtoolsPluginOptions): BunPlugin {
  const projectRoot = resolve(root)
  const require = createRequire(resolve(projectRoot, 'package.json'))
  const contributions = [...new Set(modules)].map((id) => {
    const { devtoolsModule } = require(id) as {
      devtoolsModule?: DevtoolsModule
    }

    if (!devtoolsModule?.tabs) {
      throw new Error(
        `DevTools module "${id}" must export devtoolsModule with a tabs entry`,
      )
    }

    return devtoolsModule
  })

  const entries = contributions.map(({ tabs }) =>
    tabs instanceof URL ? fileURLToPath(tabs) : tabs,
  )

  const contents =
    entries
      .map(
        (entry, index) =>
          `import { devtoolsTabs as tabs${index} } from ${JSON.stringify(entry)}`,
      )
      .join('\n') +
    `\nexport const tabs = [${entries.map((_, index) => `...tabs${index}`).join(', ')}]\n`

  const registry = fileURLToPath(new URL('./ui/registry.js', import.meta.url))

  return {
    name: 'onyxia-devtools',
    setup(build) {
      for (const contribution of contributions) {
        contribution.setup?.(build, projectRoot)
      }

      build.onLoad({ filter: /[/\\]registry\.js$/ }, ({ path }) => {
        if (path === registry) {
          return { contents, loader: 'js' }
        }
      })
    },
  }
}
