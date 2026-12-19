import { strict as assert } from 'node:assert'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'

// Keep the two private One extractions identical for the browser and native builds.
export function oneSessionPlugin(checkout: string): Bun.BunPlugin {
  const revision = Bun.spawnSync(['git', '-C', checkout, 'rev-parse', 'HEAD'])

  assert.equal(revision.exitCode, 0, 'ONYXIA_ONE_SOURCE must point to the pinned One Git checkout')
  assert.equal(revision.stdout.toString().trim(), '81f81764076c18d07fa16d751febc4bc3e7958e3')

  const packages = join(realpathSync(checkout), 'source/packages')
  const router = join(packages, 'one-v3/src/router')
  const cache = join(router, 'routeModules.tsx')

  return {
    name: 'one-session',
    setup(build) {
      build.onResolve({ filter: /^one-platform\// }, ({ path }) => {
        return { path: join(packages, 'one-v3/src/platform', path.split('/')[1], 'index.ts') }
      })

      build.onResolve({ filter: /^one-gestures$/ }, () => ({
        path: join(packages, 'one-v3/src/platform/gesture/gestures.ts'),
      }))

      build.onResolve({ filter: /^react$/ }, () => ({
        path: 'octane/universal/native',
        external: true,
      }))

      build.onResolve({ filter: /^@one\/runtime\// }, ({ path }) => ({
        path: join(packages, 'one-runtime/src', path.slice('@one/runtime/'.length) + '.ts'),
      }))

      build.onResolve({ filter: /^one-router\// }, ({ path }) => ({
        path: join(router, path.slice('one-router/'.length) + '.ts'),
      }))

      build.onResolve({ filter: /^@one\/route-manifest(\/|$)/ }, ({ path }) => ({
        path: join(packages, 'one-route-manifest/src', (path.split('/')[2] ?? 'manifest') + '.ts'),
      }))

      build.onLoad({ filter: /\/splitScope\.ts$/ }, async ({ path }) => {
        if (path !== join(router, 'splitScope.ts')) {
          return
        }

        const source = await Bun.file(path).text()
        const symbol = source.match(/^export const splitRoot = .*$/m)

        assert(symbol)
        return { contents: symbol[0], loader: 'ts' }
      })

      build.onResolve({ filter: /^one-cache$/ }, () => ({
        path: cache,
      }))

      build.onLoad({ filter: /\/routeModules\.tsx$/ }, async ({ path }) => {
        if (path !== cache) {
          return
        }

        const source = await Bun.file(path).text()
        const start = source.indexOf('export class RouteModuleCache')
        const end = source.indexOf('  async loadDocument(', start)

        assert(start >= 0 && end > start)

        const methods = source
          .slice(start, end)
          .replace('  #views = new Map<string, ComponentType>()', '')

        return { contents: methods + '}', loader: 'ts' }
      })
    },
  }
}
