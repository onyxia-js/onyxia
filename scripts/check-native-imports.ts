// Run after bun run build with the matching standalone One CLI on PATH.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const cases = [
  { imports: ['cx'], android: [], apple: [] },
  {
    imports: ['pulsar', 'recorder'],
    android: ['PulsarAndroid.kt', 'RecorderAndroid.kt'],
    apple: ['Haptics.swift', 'Recorder.swift'],
  },
  {
    imports: ['lottie', 'pulsar'],
    android: ['OnyxiaAnimation.kt', 'PulsarAndroid.kt'],
    apple: ['Animation.swift', 'Haptics.swift'],
  },
]

for (const { imports, android, apple } of cases) {
  for (const target of ['android', 'ios-simulator']) {
    const root = mkdtempSync(join(tmpdir(), 'onyxia-consumer-'))
    const pkg = join(root, 'node_modules/onyxia')
    const write = (name: string, text: string) => writeFileSync(join(root, name), text)

    console.log(target, imports, root)

    try {
      mkdirSync(join(root, 'routes'))
      mkdirSync(pkg, { recursive: true })
      cpSync('dist', join(pkg, 'dist'), { recursive: true })
      cpSync('package.json', join(pkg, 'package.json'))
      symlinkSync(resolve('node_modules'), join(pkg, 'node_modules'))
      for (const name of ['one', 'react', 'react-dom']) {
        symlinkSync(resolve('node_modules', name), join(root, 'node_modules', name))
      }

      write('package.json', '{"name":"probe","type":"module"}')
      write(
        'one.config.ts',
        imports.includes('recorder')
          ? 'export default {app:{name:"Probe"},native:{app:{audio:{microphone:"Record a voice memo."}}}}'
          : 'export default {app:{name:"Probe"}}',
      )

      write(
        'features.ts',
        imports.map((name) => `export * as ${name} from "onyxia/${name}"`).join('\n'),
      )

      write(
        'routes/index.tsx',
        `import * as features from "../features"
        export default function Home() { return <main>{Object.keys(features).join(",")}</main> }`,
      )

      execFileSync('one', ['build', '--target', target], { cwd: root, stdio: 'inherit' })

      const output = join(root, '.one/native')
      const graphs = Array.from(new Bun.Glob('**/aot-sources.json').scanSync(output))

      assert.equal(graphs.length, 1)

      const graph = await Bun.file(join(output, graphs[0])).json()
      const files = graph.modules
        .map(({ id }: { id: string }) => id)
        .filter((id: string) => id.includes('/onyxia/dist/') && /\.(swift|kt)$/.test(id))
        .map((id: string) => id.split('/').pop())
        .sort()

      assert.deepEqual(files, target === 'android' ? android : apple)

      if (target === 'android') {
        const archives = Array.from(
          new Bun.Glob('android/app-kotlin/android-app-modules/*.aar').scanSync(output),
        )

        assert.equal(
          archives.some((file) => file.endsWith('/lottie-6.7.1.aar')),
          imports.includes('lottie'),
        )

        assert.equal(
          archives.some((file) => file.endsWith('/pulsar-1.3.0.aar')),
          imports.includes('pulsar'),
        )
      } else {
        const lock = Bun.file(join(root, 'Package.resolved'))
        const pins = (await lock.exists()) ? (await lock.json()).pins : []

        assert.equal(
          pins.some((pin: { identity: string }) => pin.identity === 'lottie-ios'),
          imports.includes('lottie'),
        )
      }
    } catch (error) {
      console.error(error)
      process.exitCode = 1
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  }
}
