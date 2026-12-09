import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises'

import { tmpdir } from 'node:os'
import { join } from 'node:path'

const revision = 'f65113a6f1fed7c9737ce85f5ae7ddc5caa5723d'
const checkout = await mkdtemp(join(tmpdir(), 'onyxia-pulsar-'))
const native = 'pulsar/native/OnyxiaPulsar'

try {
  execFileSync('git', [
    'clone',
    '--quiet',
    '--depth',
    '1',
    '--branch',
    '1.4.0',
    'https://github.com/software-mansion-labs/pulsar-ios',
    checkout,
  ])

  if (
    execFileSync('git', ['-C', checkout, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim() !== revision
  ) {
    throw new Error('Pulsar iOS 1.4.0 revision changed')
  }

  const output = `dist/${native}`
  const vendor = `${output}/Vendor`

  await rm(output, { recursive: true, force: true })
  await cp(`src/${native}`, output, { recursive: true })
  await mkdir(vendor)
  await cp(join(checkout, 'LICENSE'), join(vendor, 'LICENSE'))

  const sources = join(checkout, 'Sources/Pulsar')

  for (const file of await readdir(sources, { recursive: true })) {
    if (!file.endsWith('.swift')) {
      continue
    }

    let source = await readFile(join(sources, file), 'utf8')

    if (file === 'Audio/AudioSimulator.swift') {
      if (
        createHash('sha256').update(source).digest('hex') !==
        'e713f05d3e80e7c14076c72df805cdd366819ea308a0d333bd3364eb76e19cc3'
      ) {
        throw new Error('Unexpected Pulsar audio simulator source')
      }

      // Octane's patch keeps Pulsar from changing the app audio session.
      source = source
        .replace(
          / {4}#if DEBUG\n[\s\S]*? {4}#endif\n/,
          '    self._playSound = false\n',
        )
        .replace(
          '    if (isSimulatorDevice) {\n      self._playSound = true\n    }\n',
          '',
        )
        .replace(
          '        self.deactivateAudioSession()',
          '        if self.isEngineConfigured { self.deactivateAudioSession() }',
        )
    }

    const destination = join(vendor, file)

    await mkdir(join(destination, '..'), { recursive: true })
    await writeFile(destination, `#if os(iOS)\n${source}\n#endif\n`)
  }
} finally {
  await rm(checkout, { recursive: true, force: true })
}

await cp('src/pulsar/native/android', 'dist/pulsar/native/android', {
  recursive: true,
})

// One resolves platform-suffixed TypeScript in the consumer's build.
for (const file of ['backend.ts', 'backend.ios.ts', 'backend.android.ts']) {
  await cp(`src/pulsar/${file}`, `dist/pulsar/${file}`)
}
