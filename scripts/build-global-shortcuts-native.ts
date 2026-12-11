import { cp, mkdir, rm } from 'node:fs/promises'

const native = 'global-shortcuts/native/OnyxiaGlobalShortcuts'
const files = [
  'Package.swift',
  'GlobalShortcuts.swift',
  'GlobalShortcuts.d.swift.ts',
]

const destination = `dist/${native}`

await rm(destination, { recursive: true, force: true })
await mkdir(destination, { recursive: true })

for (const file of files) {
  await cp(`src/${native}/${file}`, `${destination}/${file}`)
}
