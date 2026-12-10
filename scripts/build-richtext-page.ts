import { cp } from 'node:fs/promises'

const result = await Bun.build({
  entrypoints: ['src/richtext/page.web.ts'],
  target: 'browser',
  format: 'iife',
  minify: true,
})

if (!result.success) {
  throw new AggregateError(result.logs, 'Rich-text page build failed')
}

const script = (await result.outputs[0].text()).replace(
  /<\/script/gi,
  '<\\/script',
)

const css = (await Bun.file('src/richtext/page.module.css').text()).replace(
  /:global\(([^()]*)\)/g,
  '$1',
)

await Bun.write(
  'dist/richtext/page-assets.js',
  `export const script = ${JSON.stringify(script)};\nexport const css = ${JSON.stringify(css)};\n`,
)

// Preserve the Swift import for One's consumer build, as with the Lottie surface.
await Bun.write(
  'dist/richtext/mac-surface.tsx',
  Bun.file('src/richtext/mac-surface.tsx'),
)

await Bun.write(
  'dist/richtext/mac-surface.js',
  'export { default } from "./mac-surface.tsx";\n',
)

await cp(
  'src/richtext/native/OnyxiaRichText',
  'dist/richtext/native/OnyxiaRichText',
  { recursive: true },
)

await Bun.write(
  'dist/richtext/surface.module.css',
  Bun.file('src/richtext/surface.module.css'),
)
