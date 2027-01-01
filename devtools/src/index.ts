import { generateCatalog } from './preview/catalog.js'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { BunPlugin } from 'bun'

/** Configure DevTools contributions in a Bun or One build. */
export interface DevtoolsPluginOptions {
  /** Register both panels and instrumentation from these modules. */
  modules?: readonly string[]
  /** Register only the contributed tabs, in order after combined modules. */
  panels?: readonly string[]
  /** Install only the build hooks in the inspected app. */
  instrumentation?: readonly string[]
  /** Directory used to resolve module specifiers. Defaults to the working directory. */
  root?: string
  /** Configure discovery and module replacements in standalone previews. */
  previews?: {
    /** App-relative patterns for named examples. */
    include?: readonly string[]
    /** App-relative import paths or package names mapped to preview-only replacement files. */
    mocks?: Readonly<Record<string, string>>
  }
}

/** A build-time contribution exported as `devtoolsModule` by a configured module. */
export interface DevtoolsModule {
  /** Contribute the standalone development catalog. */
  previews?: true
  /** Omit production-only transformations in the preview host. */
  productionOnly?: boolean
  /** Absolute path or file URL of a module exporting a `devtoolsTabs` array. */
  tabs?: string | URL
  /** Register synchronous Bun hooks for collecting data in the inspected app. */
  setup?(build: Parameters<BunPlugin['setup']>[0], root: string, preview?: boolean): void
}

/**
 * Resolve DevTools modules, register their build hooks, and supply their tabs to the workspace.
 *
 * @featured
 */
export function devtoolsPlugin({
  previews,
  modules = [],
  panels = [],
  instrumentation = [],
  root,
}: DevtoolsPluginOptions): DevtoolsPlugin {
  let enabled = false
  const projectRoot = resolve(root ?? process.cwd())
  const require = createRequire(resolve(projectRoot, 'package.json'))
  const panelIds = new Set(panels)
  const hookIds = new Set(instrumentation)
  const entries: string[] = []
  const contributions: DevtoolsModule[] = []

  for (const id of new Set([...modules, ...panels, ...instrumentation])) {
    const { devtoolsModule } = require(id) as { devtoolsModule?: DevtoolsModule }

    if (
      !devtoolsModule ||
      !(devtoolsModule.tabs || devtoolsModule.setup || devtoolsModule.previews)
    ) {
      throw new Error(
        `DevTools module "${id}" must export devtoolsModule with tabs, setup or previews`,
      )
    }

    if (devtoolsModule.previews && modules.includes(id)) {
      enabled = true
    }

    const { tabs, setup } = devtoolsModule

    if (panelIds.has(id) && !tabs) {
      throw new Error(`DevTools module "${id}" has no tabs`)
    }

    if (hookIds.has(id) && !setup) {
      throw new Error(`DevTools module "${id}" has no setup`)
    }

    if (tabs && (modules.includes(id) || panelIds.has(id))) {
      entries.push(tabs instanceof URL ? fileURLToPath(tabs) : tabs)
    }

    if (setup && (modules.includes(id) || hookIds.has(id))) {
      contributions.push(devtoolsModule)
    }
  }

  const contents =
    entries
      .map(
        (entry, index) => `import { devtoolsTabs as tabs${index} } from ${JSON.stringify(entry)}`,
      )
      .join('\n') +
    `\nexport const tabs = [${entries.map((_, index) => `...tabs${index}`).join(', ')}]\n`

  const registry = fileURLToPath(new URL('./ui/registry.js', import.meta.url))

  function setup(build: Parameters<BunPlugin['setup']>[0], preview = false, appRoot = projectRoot) {
    if (preview && previews?.mocks) {
      const mocks = new Map<string, string>()

      for (const [key, file] of Object.entries(previews.mocks)) {
        const path = resolve(appRoot, file)

        if (!existsSync(path)) {
          throw Error('Missing preview mock: ' + file)
        }

        mocks.set(key.startsWith('.') ? resolve(appRoot, key) : key, path)
      }

      build.onResolve({ filter: /.*/ }, ({ path, importer }) => {
        const key = path.startsWith('.') ? resolve(dirname(importer), path) : path
        const replacement = mocks.get(key) ?? mocks.get(key.replace(/\.[jt]sx?$/, ''))

        if (replacement) {
          return { path: replacement }
        }
      })
    }

    for (const contribution of contributions) {
      if (!preview || !contribution.productionOnly) {
        contribution.setup?.(build, projectRoot, preview)
      }
    }

    if (!entries.length) {
      return
    }

    build.onLoad({ filter: /[/\\]registry\.js$/ }, ({ path }) => {
      if (path === registry) {
        return { contents, loader: 'js' }
      }
    })
  }

  return {
    name: 'onyxia-devtools',
    previewCatalog: enabled ? () => generateCatalog(projectRoot, previews?.include) : undefined,
    setup: (build) => setup(build),
    setupPreview: (build, appRoot) => setup(build, true, root ? projectRoot : appRoot),
  }
}

type DevtoolsPlugin = BunPlugin & {
  previewCatalog?: () => ReturnType<typeof generateCatalog>
  setupPreview: (builder: Parameters<BunPlugin['setup']>[0], appRoot?: string) => void
}

/** Configure the dedicated One development host. */
export function previewPlugins(plugins: BunPlugin[], appRoot?: string): BunPlugin[] {
  // One may rebuild the previous graph before the next catalog scan.
  const removed: BunPlugin = {
    name: 'removed-preview',
    setup(build) {
      build.onLoad({ filter: /[.]preview[.]tsx$|preview[.]setup[.]tsx$/ }, ({ path }) => {
        if (!existsSync(path)) {
          return { contents: 'export default function Removed(){return null}', loader: 'js' }
        }
      })
    },
  }

  return [
    removed,
    ...plugins.map((plugin) =>
      plugin.name === 'onyxia-devtools' && 'setupPreview' in plugin
        ? {
            name: plugin.name,
            setup: (build: Parameters<BunPlugin['setup']>[0]) =>
              (plugin as DevtoolsPlugin).setupPreview(build, appRoot),
          }
        : plugin,
    ),
  ]
}
