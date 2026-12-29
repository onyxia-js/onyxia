import { cp, rm } from 'node:fs/promises'
import { $, Glob } from 'bun'

import { resetRules } from '../src/reset/rules'

await $`tsc`
await $`ark emit`
await $`tsc -p tsconfig.web.json`

await copyAssets()
await buildNativeModules()
await $`bun scripts/rewrite-internal-imports.ts`
if (Bun.argv.includes('--docs')) {
  await $`bun scripts/update-module-readmes.ts`
}

await $`bun scripts/copy-module-readmes.ts`

async function copySource(path: string) {
  await cp(`src/${path}`, `dist/${path}`, { recursive: true })
}

async function copyAssets() {
  const css = Object.entries(resetRules(false)).map(([selector, declarations]) => {
    const body = Object.entries(declarations).map(([key, value]) => {
      const property = key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())

      return `  ${property}: ${value};`
    })

    return `${selector} {\n${body.join('\n')}\n}`
  })

  const path = 'src/reset/reset.module.css'
  const generated = '/* Generated from rules.ts by bun run build. */\n' + css.join('\n\n') + '\n'

  if (
    (await Bun.file(path)
      .text()
      .catch(() => '')) !== generated
  ) {
    await Bun.write(path, generated)
  }

  for await (const path of new Glob('**/*.module.css').scan('src')) {
    await copySource(path)
  }

  await copySource('lightbox/LICENSE.lightbox')
}

async function buildNativeModules() {
  for (const module of ['files', 'recorder', 'video-frame', 'tray']) {
    await copySource(`${module}/native`)
  }

  await copySource('tray/backend.macos.ts')

  // Only ship the Swift package sources, even after a local native build.
  const shortcuts = 'global-shortcuts/native/OnyxiaGlobalShortcuts'

  await rm(`dist/${shortcuts}`, { recursive: true, force: true })
  for (const file of ['Package.swift', 'GlobalShortcuts.swift', 'GlobalShortcuts.d.swift.ts']) {
    await copySource(`${shortcuts}/${file}`)
  }

  await $`bun scripts/build-lottie-native.ts`
  await $`bun scripts/build-pulsar.ts`
}
