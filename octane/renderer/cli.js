#!/usr/bin/env bun
import { join } from 'node:path'
import { homedir } from 'node:os'
import { realpathSync, existsSync, copyFileSync, constants, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const root = realpathSync(process.cwd())
const [command, ...args] = process.argv.slice(2)
const one =
  process.env.ONE_CLI ?? join(process.env.ONE_CLI_PREFIX ?? join(homedir(), '.local'), 'bin/one')

function run(argv, host = false) {
  const env = { ...process.env }

  if (host) {
    env.BUN_BE_BUN = '1'
  } else {
    delete env.BUN_BE_BUN
  }

  const result = spawnSync(one, argv, { env, stdio: 'inherit' })

  if (result.error) {
    throw result.error
  }

  process.exit(result.status ?? 1)
}

if (command === 'init') {
  const files = [
    'one.config.ts',
    'tsconfig.json',
    'app/index.tsx',
    'app/next.tsx',
    'app/edit.tsx',
    'app/choices.tsx',
    'app/motion.tsx',
    'app/gallery.tsx',
    'app/media.tsx',
    'app/home.module.css',
    'app/home.module.css.d.ts',
  ]

  const conflicts = files.filter((path) => existsSync(join(root, path)))

  if (conflicts.length) {
    throw Error('Starter would overwrite ' + conflicts.join(', '))
  }

  mkdirSync(join(root, 'app'), { recursive: true })
  for (const path of files) {
    copyFileSync(join(import.meta.dir, 'starter', path), join(root, path), constants.COPYFILE_EXCL)
  }

  console.log('Created Octane routes and One config. Run bunx onyxia-octane doctor.')
  process.exit(0)
}

if (command === 'android' || command === 'ios') {
  run(['build', '--target', command === 'ios' ? 'ios-simulator' : 'android', ...args])
}

if (!['dev', 'build', 'static', 'doctor'].includes(command)) {
  console.error('Usage: onyxia-octane init | dev [port] | build | static | android | ios | doctor')
  process.exit(1)
}

if (!process.env.BUN_BE_BUN) {
  run([import.meta.path, command, ...args], true)
}

const { web } = await import('./config.js')
const config = (await import(join(root, 'one.config.ts'))).default

if (!config.nativeCompiler?.plugins?.some((p) => p.name === 'onyxia-octane')) {
  throw Error('Export octane({...}) from one.config.ts')
}

if (command === 'doctor') {
  const pkg = await Bun.file(join(import.meta.dir, '../package.json')).json()

  for (const name of ['one', 'octane']) {
    const manifest = await Bun.file(join(root, 'node_modules', name, 'package.json')).json()

    if (manifest.version !== pkg.peerDependencies[name]) {
      throw Error(
        'Expected ' + name + ' ' + pkg.peerDependencies[name] + ', found ' + manifest.version,
      )
    }

    console.log(name, manifest.version)
  }

  const env = { ...process.env }

  delete env.BUN_BE_BUN

  const version = spawnSync(one, ['--version'], { env, encoding: 'utf8' })

  if (version.error) {
    throw version.error
  }

  const expected = 'one v' + pkg.peerDependencies.one

  if (version.status !== 0 || version.stdout.trim() !== expected) {
    throw Error('Expected ' + expected + ' at ' + one + '. Set ONE_CLI to the matching executable.')
  }

  console.log(version.stdout.trim())
  process.exit(0)
}

const result = await web(
  root,
  config,
  command === 'build' ? 'bun' : command,
  Number(args[0] ?? 8081),
)

console.log(result.url?.origin ?? result.server ?? result.assets)
