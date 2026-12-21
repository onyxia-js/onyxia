import { defineCatalog } from '@json-render/core'
import { schema } from '@json-render/react/schema'
import { type, type ArkErrors } from 'arktype'

const height = type('80 <= number.integer <= 1200')
const label = type('1 <= string <= 200')
const stackProps = type({ '+': 'delete', gap: '0 <= number.integer <= 64' })
const chartProps = type({
  '+': 'delete',
  accessibilityLabel: label,
  type: "'bar' | 'line'",
  width: '80 <= number.integer <= 2400',
  height,
  data: type({ '+': 'delete', x: label, y: 'number' }).array().atLeastLength(1).atMostLength(500),
})

const switchProps = type({ '+': 'delete', label, checked: 'boolean' })
const gridProps = type({
  '+': 'delete',
  label,
  height,
  headers: label.array().atLeastLength(1).atMostLength(20),
  rows: type('string[] <= 20').array().atMostLength(500),
})

type CatalogProps = NonNullable<
  Parameters<typeof schema.createCatalog>[0]['components']
>[string]['props']

type PromptSchema = {
  type?: string
  properties?: Record<string, PromptSchema>
  items?: PromptSchema
  enum?: readonly unknown[]
  const?: unknown
  anyOf?: readonly PromptSchema[]
}

type PromptDefinition = {
  _def: {
    type: string
    shape?: Record<string, PromptDefinition>
    element?: PromptDefinition
    entries?: readonly unknown[]
    value?: unknown
    innerType?: PromptDefinition
  }
}

// json-render reads this metadata for prompts and safeParse for prop validation.
function promptDefinition(schema: PromptSchema): PromptDefinition {
  const literals = schema.anyOf?.map((branch) => branch.const)

  if (schema.enum || literals?.every((value) => value !== undefined)) {
    return { _def: { type: 'enum', entries: schema.enum ?? literals } }
  }

  if (schema.const !== undefined) {
    return { _def: { type: 'literal', value: schema.const } }
  }

  if (schema.properties) {
    const shape = Object.fromEntries(
      Object.entries(schema.properties).map(([key, field]) => [key, promptDefinition(field)]),
    )

    return { _def: { type: 'object', shape } }
  }

  if (schema.items) {
    return { _def: { type: 'array', element: promptDefinition(schema.items) } }
  }

  return { _def: { type: schema.type === 'integer' ? 'number' : (schema.type ?? 'unknown') } }
}

function catalogProps<T extends object>(
  validator: { (value: unknown): T | ArkErrors; toJsonSchema(): unknown },
  variants?: Record<string, string>,
) {
  const definition = promptDefinition(validator.toJsonSchema() as PromptSchema)
  const names = Object.keys(variants ?? {})

  if (names.length && definition._def.shape) {
    definition._def.shape.variant = {
      _def: { type: 'optional', innerType: { _def: { type: 'enum', entries: names } } },
    }
  }

  const props = {
    ...definition,
    safeParse(value: unknown) {
      const result = validator(value)

      if (result instanceof type.errors) {
        return {
          success: false as const,
          data: undefined,
          error: {
            issues: result.issues.map(({ path, message }) => ({
              code: 'custom',
              path: [...path],
              message,
            })),
          },
        }
      }

      const variant =
        names.length && typeof value === 'object' && value !== null && 'variant' in value
          ? value.variant
          : undefined

      if (names.length && variant !== undefined && !names.some((name) => name === variant)) {
        return {
          success: false as const,
          data: undefined,
          error: { issues: [{ code: 'custom', path: ['variant'], message: 'Unknown variant' }] },
        }
      }

      return {
        success: true as const,
        data: typeof variant === 'string' ? { ...result, variant } : result,
      }
    },
  }

  return props as typeof props & CatalogProps
}

/** Component definitions for composing an app-specific json-render catalog. */
export const onyxiaComponents = {
  Stack: {
    description: 'Arrange children vertically.',
    slots: ['default'],
    props: catalogProps(stackProps),
  },
  Chart: {
    description: 'Plot labeled numeric values. Dimensions are in layout pixels.',
    props: catalogProps(chartProps),
  },
  Switch: {
    description: 'Toggle a boolean. Use $bindState on checked for editing.',
    props: catalogProps(switchProps),
  },
  DataGrid: {
    description: 'Show rows of text cells in header order.',
    props: catalogProps(gridProps),
  },
}

/** Starter catalog for prompting and validating generated layouts. */
export const onyxiaCatalog = defineCatalog(schema, { components: onyxiaComponents, actions: {} })

/** Variant names per component. Only the keys are included in generated prompts. */
export type OnyxiaVariants = Partial<Record<keyof typeof onyxiaComponents, Record<string, string>>>

/** Build a catalog using the same variant map as the application's registry. */
export function createOnyxiaCatalog(variants: OnyxiaVariants = {}) {
  const { Stack, Chart, Switch, DataGrid } = onyxiaComponents

  return defineCatalog(schema, {
    components: {
      Stack: { ...Stack, props: catalogProps(stackProps, variants.Stack) },
      Chart: { ...Chart, props: catalogProps(chartProps, variants.Chart) },
      Switch: { ...Switch, props: catalogProps(switchProps, variants.Switch) },
      DataGrid: { ...DataGrid, props: catalogProps(gridProps, variants.DataGrid) },
    },
    actions: {},
  })
}
