import { defineConfig } from '@pandacss/dev'
import { pandaPreset } from 'onyxia/pandacss/preset'

export default defineConfig({
  presets: ['@pandacss/preset-base', '@pandacss/preset-panda', pandaPreset],
  include: ['routes/**/*.{ts,tsx}'],
  outdir: 'styled-system',
  cssVarRoot: ':where(:root)',
  outExtension: 'mjs',
  forceImportExtension: true,
  theme: {
    extend: {
      semanticTokens: {
        colors: {
          onyxia: {
            primary: { value: { base: '#3a5ccc', _dark: '#a9baff' } },
            chart: {
              series1: { value: { base: '#3a5ccc', _dark: '#a9baff' } },
            },
          },
        },
      },
      recipes: {
        onyxiaButton: {
          variants: {
            variant: {
              brand: {
                backgroundColor: 'onyxia.primary',
                color: 'onyxia.onPrimary',
                _hover: { backgroundColor: 'onyxia.primary/85' },
              },
            },
          },
          defaultVariants: { variant: 'brand' },
        },
        onyxiaTextInput: {
          variants: {
            variant: {
              brand: {
                borderColor: 'onyxia.primary',
                _focusVisible: { outlineColor: 'onyxia.primary' },
              },
            },
          },
          defaultVariants: { variant: 'brand', size: 'md' },
        },
      },
      slotRecipes: {
        onyxiaSelect: {
          variants: {
            density: {
              comfortable: {
                trigger: { minHeight: '11', paddingInline: '4' },
                item: { padding: '3' },
              },
              compact: {
                trigger: { minHeight: '9', paddingInline: '2' },
                item: { padding: '2' },
              },
            },
            variant: {
              brand: {
                trigger: {
                  borderColor: 'onyxia.primary',
                  _focusVisible: { outlineColor: 'onyxia.primary' },
                },
              },
            },
          },
          defaultVariants: {
            variant: 'brand',
            size: 'md',
            density: 'comfortable',
          },
        },
      },
    },
  },
})
