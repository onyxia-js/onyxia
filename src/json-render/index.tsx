import { defineRegistry, useBoundProp, type Components } from '@json-render/react'
import { Chart } from 'onyxia/charts/index.js'
import { Switch } from 'onyxia/controls/index.js'
import { DataGrid } from 'onyxia/data-grid/index.js'
import { cx } from 'onyxia/cx/index.js'
import {
  onyxiaCatalog,
  createOnyxiaCatalog,
  type OnyxiaVariants,
} from 'onyxia/json-render/catalog/index.js'

/** App-owned styling for the built-in One views. */
export interface OnyxiaStyles {
  /** Root classes applied regardless of variant. */
  classNames?: Partial<Record<keyof OnyxiaVariants, string>>
  /** Additional classes selected by a generated variant name. */
  variants?: OnyxiaVariants
}

function createViews(
  catalog: ReturnType<typeof createOnyxiaCatalog>,
  styles: OnyxiaStyles,
): Components<typeof catalog> {
  const { components } = catalog.data
  function classes(name: keyof OnyxiaVariants, props: object) {
    const variant = 'variant' in props ? props.variant : undefined
    const choices = styles.variants?.[name]

    return (
      cx(
        styles.classNames?.[name],
        choices && typeof variant === 'string' && Object.hasOwn(choices, variant)
          ? choices[variant]
          : undefined,
      ) || undefined
    )
  }

  return {
    Stack({ props, children }) {
      const result = components.Stack.props.safeParse(props)

      return result.success ? (
        <div
          className={classes('Stack', result.data)}
          style={{ display: 'flex', flexDirection: 'column', gap: result.data.gap }}
        >
          {children}
        </div>
      ) : null
    },
    Chart({ props }) {
      const result = components.Chart.props.safeParse(props)

      if (!result.success) {
        return null
      }

      const { type, data, accessibilityLabel, width, height } = result.data
      const frame = { accessibilityLabel, width, height, className: classes('Chart', result.data) }

      return type === 'bar' ? (
        <Chart {...frame} type="bar" data={data} />
      ) : (
        <Chart {...frame} type="line" series={[{ name: frame.accessibilityLabel, values: data }]} />
      )
    },
    Switch({ props, bindings }) {
      const result = components.Switch.props.safeParse(props)
      const [checked, setChecked] = useBoundProp(result.data?.checked, bindings?.checked)

      return result.success ? (
        <Switch
          className={classes('Switch', result.data)}
          label={result.data.label}
          checked={checked}
          disabled={!bindings?.checked}
          onCheckedChange={setChecked}
        />
      ) : null
    },
    DataGrid({ props }) {
      const result = components.DataGrid.props.safeParse(props)

      if (!result.success) {
        return null
      }

      const { headers, rows, label, height } = result.data

      return (
        <DataGrid<string[]>
          className={classes('DataGrid', result.data)}
          label={label}
          height={height}
          options={{
            data: rows,
            columns: headers.map((header, index) => ({
              id: String(index),
              header,
              accessorFn: (row) => row[index] ?? '',
            })),
          }}
        />
      )
    },
  }
}

/** Build a styled json-render registry without replacing input validation or state bindings. */
export function createOnyxiaRegistry(styles: OnyxiaStyles = {}) {
  const catalog = createOnyxiaCatalog(styles.variants)

  return defineRegistry(catalog, { components: createViews(catalog, styles) }).registry
}

/** One renderers for the starter catalog. Spread these into defineRegistry to override individual views. */
export const onyxiaViews: Components<typeof onyxiaCatalog> = createViews(onyxiaCatalog, {})
/** Ready-to-use registry for json-render's Renderer. */
export const onyxiaRegistry = defineRegistry(onyxiaCatalog, { components: onyxiaViews }).registry
