import { defineConfig } from '@pandacss/dev'
import { pandaPreset } from 'onyxia/pandacss/preset'

export default defineConfig({
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda', pandaPreset],
  include: ['routes/**/*.{ts,tsx}'],
  outdir: 'styled-system',
  cssVarRoot: ':where(:root)',
  outExtension: 'mjs',
  forceImportExtension: true,
})
