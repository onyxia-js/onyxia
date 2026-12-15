import { defineRegistry, useBoundProp, type Components } from '@json-render/react'
import { Chart } from 'onyxia/charts/index.js'
import { Switch } from 'onyxia/controls/index.js'
import { DataGrid } from 'onyxia/data-grid/index.js'
import { onyxiaCatalog, onyxiaComponents } from 'onyxia/json-render/catalog/index.js'

/** One renderers for the starter catalog. Spread these into defineRegistry to override individual views. */
export const onyxiaViews: Components<typeof onyxiaCatalog> = {
  Stack({ props, children }) {
    const result = onyxiaComponents.Stack.props.safeParse(props)

    return result.success ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: result.data.gap }}>
        {children}
      </div>
    ) : null
  },
  Chart({ props }) {
    const result = onyxiaComponents.Chart.props.safeParse(props)

    if (!result.success) {
      return null
    }

    const { type, data, ...frame } = result.data

    return type === 'bar' ? (
      <Chart {...frame} type="bar" data={data} />
    ) : (
      <Chart {...frame} type="line" series={[{ name: frame.accessibilityLabel, values: data }]} />
    )
  },
  Switch({ props, bindings }) {
    const result = onyxiaComponents.Switch.props.safeParse(props)
    const [checked, setChecked] = useBoundProp(result.data?.checked, bindings?.checked)

    return result.success ? (
      <Switch
        label={result.data.label}
        checked={checked}
        disabled={!bindings?.checked}
        onCheckedChange={setChecked}
      />
    ) : null
  },
  DataGrid({ props }) {
    const result = onyxiaComponents.DataGrid.props.safeParse(props)

    if (!result.success) {
      return null
    }

    const { headers, rows, label, height } = result.data

    return (
      <DataGrid<string[]>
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

/** Ready-to-use registry for json-render's Renderer. */
export const onyxiaRegistry = defineRegistry(onyxiaCatalog, { components: onyxiaViews }).registry
