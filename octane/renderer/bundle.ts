import { createOctaneCompiler } from 'octane/compiler/bundler'
import { copyFile, cp } from 'node:fs/promises'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { devDependencies } from '../../package.json'
import { oneSessionPlugin } from './plugin'

export async function bundleRenderer(stage: string) {
  const checkout = process.env.ONYXIA_ONE_SOURCE ?? join(stage, 'one-source')

  if (!process.env.ONYXIA_ONE_SOURCE) {
    execFileSync(
      'git',
      [
        'clone',
        '--quiet',
        '--depth',
        '1',
        '--branch',
        'v' + devDependencies.one,
        'https://github.com/onejs/one.git',
        checkout,
      ],
      { stdio: 'inherit' },
    )
  }

  const plugin = oneSessionPlugin(checkout)
  const dir = join(stage, 'renderer')

  for (const platform of ['android', 'ios', 'web']) {
    for (const file of platform === 'web'
      ? [
          'client',
          'server',
          'router',
          'ssr-router',
          'interaction',
          'ssr-interaction',
          'media',
          'ssr-media',
        ]
      : ['host']) {
      const server = file === 'server' || file.startsWith('ssr-')
      const result = await Bun.build({
        entrypoints: [
          join(
            import.meta.dir,
            platform === 'web' ? 'web/' + file.replace('ssr-', '') + '.ts' : 'native/host.ts',
          ),
        ],
        target: 'browser',
        format: 'esm',
        minify: { whitespace: true },
        external: ['octane', '@onyxia-js/octane/router'],
        define: {
          PLATFORM: JSON.stringify(platform),
          'process.env.NODE_ENV': 'process.env.NODE_ENV',
          'process.env.ONE_PLATFORM': JSON.stringify(platform),
          'process.env.VXRN_PLATFORM': JSON.stringify(platform),
          'process.env.ONE_BASE_PATH': '""',
        },
        plugins: [
          plugin,
          {
            name: 'octane-interaction',
            setup(build) {
              build.onLoad({ filter: /\/web\/interaction\.ts$/ }, async ({ path }) => {
                const source = await Bun.file(path).text()
                const result = createOctaneCompiler({ root: import.meta.dir }).transform(
                  source,
                  path,
                  {
                    environment: server ? 'server' : 'client',
                    dev: false,
                    explicitRuntimeRequests: true,
                    hmr: false,
                  },
                )

                assert(result && result.kind !== 'none')
                return { contents: result.code, loader: 'ts' }
              })
            },
          },
        ],
      })

      assert.equal(result.outputs.length, 1)

      let code = await result.outputs[0].text()

      if (platform !== 'web' || server) {
        code = code.replaceAll(
          'from"octane"',
          server ? 'from"octane/server"' : 'from"octane/universal/native"',
        )
      }

      await Bun.write(join(dir, (platform === 'web' ? file : platform) + '.js'), code)
    }
  }

  for (const file of [
    'config.js',
    'cli.js',
    'config.d.ts',
    'router.d.ts',
    'interaction.d.ts',
    'media.d.ts',
    'native-media.js',
    'tsconfig.json',
  ]) {
    await copyFile(join(import.meta.dir, file), join(dir, file))
  }

  await cp(join(import.meta.dir, 'starter'), join(dir, 'starter'), { recursive: true })
  await copyFile(join(checkout, 'LICENSE'), join(dir, 'LICENSE.one'))
}

export const rendererExports = {
  './renderer': { types: './renderer/config.d.ts', default: './renderer/config.js' },
  './router': {
    types: './renderer/router.d.ts',
    'octane-ssr': './renderer/ssr-router.js',
    default: './renderer/router.js',
  },
  './interaction': {
    types: './renderer/interaction.d.ts',
    'octane-ssr': './renderer/ssr-interaction.js',
    default: './renderer/interaction.js',
  },
  './media': {
    types: './renderer/media.d.ts',
    'octane-ssr': './renderer/ssr-media.js',
    default: './renderer/media.js',
  },
  './tsconfig': './renderer/tsconfig.json',
}
