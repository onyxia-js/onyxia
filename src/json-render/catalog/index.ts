import { defineCatalog } from '@json-render/core'
import { schema } from '@json-render/react/schema'
import { z } from 'zod'

const height = z.number().int().min(80).max(1200)
const label = z.string().min(1).max(200)

/** Component definitions for composing an app-specific json-render catalog. */
export const onyxiaComponents = {
  Stack: {
    description: 'Arrange children vertically.',
    slots: ['default'],
    props: z.object({ gap: z.number().int().min(0).max(64) }),
  },
  Chart: {
    description: 'Plot labeled numeric values. Dimensions are in layout pixels.',
    props: z.object({
      accessibilityLabel: label,
      type: z.enum(['bar', 'line']),
      width: z.number().int().min(80).max(2400),
      height,
      data: z
        .array(z.object({ x: label, y: z.number() }))
        .min(1)
        .max(500),
    }),
  },
  Switch: {
    description: 'Toggle a boolean. Use $bindState on checked for editing.',
    props: z.object({ label, checked: z.boolean() }),
  },
  DataGrid: {
    description: 'Show rows of text cells in header order.',
    props: z.object({
      label,
      height,
      headers: z.array(label).min(1).max(20),
      rows: z.array(z.array(z.string()).max(20)).max(500),
    }),
  },
}

/** Starter catalog for prompting and validating generated layouts. */
export const onyxiaCatalog = defineCatalog(schema, { components: onyxiaComponents, actions: {} })

/** Variant names per component. Only the keys are included in generated prompts. */
export type OnyxiaVariants = Partial<Record<keyof typeof onyxiaComponents, Record<string, string>>>

function variantProps(variants?: Record<string, string>) {
  const names = Object.keys(variants ?? {})

  return names.length ? { variant: z.enum(names).optional() } : {}
}

/** Build a catalog using the same variant map as the application's registry. */
export function createOnyxiaCatalog(variants: OnyxiaVariants = {}) {
  const { Stack, Chart, Switch, DataGrid } = onyxiaComponents

  return defineCatalog(schema, {
    components: {
      Stack: { ...Stack, props: Stack.props.extend(variantProps(variants.Stack)) },
      Chart: { ...Chart, props: Chart.props.extend(variantProps(variants.Chart)) },
      Switch: { ...Switch, props: Switch.props.extend(variantProps(variants.Switch)) },
      DataGrid: { ...DataGrid, props: DataGrid.props.extend(variantProps(variants.DataGrid)) },
    },
    actions: {},
  })
}
