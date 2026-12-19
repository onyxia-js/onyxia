import { createOctaneCompiler } from 'octane/compiler/bundler'
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'

const directory = import.meta.dir
const file = (path) => ({ kind: 'file', path })
const packages = join(dirname(Bun.resolveSync('one/package.json', directory)), 'dist-lib/packages')
const { composeSourceMaps } = await import(join(packages, 'one-bundler/src/sourceMap.js'))
const { routeFiles } = await import(join(packages, 'one-route-manifest/src/files.js'))
const { selectRouteFiles } = await import(join(packages, 'one-route-manifest/src/routeEntries.js'))

function nativeEntry(root, router, platform, options) {
  const app = resolve(root, router.root)
  const files = selectRouteFiles(routeFiles(app, { ignored: router.ignoredRouteFiles }), {
    platform,
  })

  const imports = [],
    routes = []

  for (const { file: path } of files.values()) {
    if (!path.endsWith('x') || path.includes('+api')) {
      continue
    }

    const name = 'route' + imports.length

    imports.push('import * as ' + name + ' from ' + JSON.stringify(join(app, path)))
    routes.push(JSON.stringify('./' + path.replace(/^\.\//, '')) + ':()=>' + name)
  }

  if (!routes.length) {
    throw Error('No Octane TSX routes found in ' + app)
  }

  const output = join(root, '.one', 'octane')

  mkdirSync(output, { recursive: true })

  const entry = join(output, platform + '.js')

  writeFileSync(
    entry,
    [
      ...imports,
      'import {launch} from "@onyxia-js/octane/router"',
      'launch({' +
        routes.join(',') +
        '},' +
        JSON.stringify(options) +
        ').catch(error=>{console.error(error);throw error})',
    ].join('\n'),
  )

  return file(entry)
}

function plugin(root, router, options) {
  const web = createOctaneCompiler({ root })
  const native = createOctaneCompiler({
    root,
    renderers: {
      default: 'one',
      registry: { one: { module: 'octane/universal/native', target: 'universal', text: 'host' } },
    },
  })

  return {
    name: 'onyxia-octane',
    resolve(id, importer, env) {
      const platform = env.platform
      const server = env.consumer === 'server'

      if (platform === 'android' || platform === 'ios') {
        if (/\/one-runtime\/src\/one\/native-stylesheets\.(tsx|js)$/.test(id)) {
          return file(join(directory, platform + '.js'))
        }

        if (id.endsWith('/one-entry.tsx')) {
          return nativeEntry(root, router, platform, options)
        }

        if (id === '@onyxia-js/octane/media') {
          return file(join(directory, 'native-media.js'))
        }

        if (id === 'octane/universal/native') {
          return file(Bun.resolveSync(id, root))
        }

        if (
          id === '@onyxia-js/octane/router' ||
          id === '@onyxia-js/octane/controls' ||
          id === '@onyxia-js/octane/interaction'
        ) {
          return file(join(directory, platform + '.js'))
        }
      } else if (platform === 'web') {
        if (id === join(directory, 'client.js')) {
          return file(join(directory, server ? 'server.js' : 'client.js'))
        }

        if (id === '@onyxia-js/octane/router') {
          return file(join(directory, server ? 'ssr-router.js' : 'router.js'))
        }

        if (id === '@onyxia-js/octane/media') {
          return file(join(directory, server ? 'ssr-media.js' : 'media.js'))
        }

        if (id === '@onyxia-js/octane/interaction') {
          return file(join(directory, server ? 'ssr-interaction.js' : 'interaction.js'))
        }

        if (server && id.startsWith('@onyxia-js/octane/')) {
          const path = Bun.resolveSync(id, root)

          if (path.includes('/@onyxia-js/octane/dist/')) {
            return file(path.replace('/@onyxia-js/octane/dist/', '/@onyxia-js/octane/ssr/'))
          }
        }
      }
    },
    transform: {
      filter: /\.[jt]sx?$/,
      run(module, id, env) {
        if (
          !id.startsWith(root + '/') ||
          id.includes('/node_modules/') ||
          id.includes('/.one/') ||
          typeof module.contents !== 'string'
        ) {
          return
        }

        const compiler = env.platform === 'web' ? web : native
        const result = compiler.transform(module.contents, id, {
          environment: env.consumer,
          dev: env.mode === 'development',
          explicitRuntimeRequests: true,
          hmr: false,
        })

        if (!result || result.kind === 'none') {
          return
        }

        return {
          ...module,
          contents: result.code,
          loader: result.kind === 'compile' ? 'js' : module.loader,
          map: result.map ? composeSourceMaps(JSON.stringify(result.map), module.map) : undefined,
          watchFiles: [
            ...(module.watchFiles ?? []),
            ...result.dependencies,
            ...result.missingDependencies,
          ],
        }
      },
    },
  }
}

export function octane({ root = process.cwd(), serverURL, href, ...config } = {}) {
  root = realpathSync(root)

  const router = { root: 'app', ...config.router }
  const compiler = plugin(root, router, { serverURL, href, scheme: config.app?.scheme })

  return {
    ...config,
    router,
    react: { ...config.react, compiler: false },
    native: { css: true, ...config.native, reactNative: false },
    nativeCompiler: {
      ...config.nativeCompiler,
      plugins: [compiler, ...(config.nativeCompiler?.plugins ?? [])],
    },
  }
}

export async function web(root, config, command, port = 8081) {
  const plugins = config.nativeCompiler.plugins.filter((p) => p.name === 'onyxia-octane')
  const options = {
    root,
    renderer: join(directory, 'client.js'),
    routerRoot: config.router.root,
    oneOptions: { ...config, devtools: false },
    clientPlugins: plugins,
    serverPlugins: plugins,
  }

  if (command === 'dev') {
    const { createWebDevServer } = await import(join(packages, 'one-native-engine/src/web.js'))

    return createWebDevServer({ ...options, host: '127.0.0.1', port, cacheDir: join(root, '.one') })
  }

  const { buildApp } = await import(join(packages, 'one-bundler/src/buildApp.js'))

  return buildApp({
    ...options,
    target: command,
    cacheKey: String(Date.now()),
    outdir: join(root, 'dist'),
  })
}
