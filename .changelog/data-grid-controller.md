---
hype: 58
---

### Share a grid with independently updating controls

Share one table between `DataGrid` and custom controls. A component that reads only `sorting` can skip re-rendering when the row selection changes.

**Breaking change** — Replace `useGridTable(options)` with `useDataGrid(options)`. Access the table through `grid.table` and replace `useGridTableState(table)` with `useSnapshot(grid.state$)`.

```tsx
import { DataGrid, useDataGrid, type GridController } from 'onyxia/data-grid'
import { useSnapshot } from 'onyxia/valtio'

type Person = { name: string }

function SortCount({ grid }: { grid: GridController<Person> }) {
  const { sorting } = useSnapshot(grid.state$)
  return <span>Sorted columns {sorting.length}</span>
}

function People({ data }: { data: Person[] }) {
  const grid = useDataGrid({ data, columns: [{ accessorKey: 'name' }] })
  return (
    <>
      <SortCount grid={grid} />
      <DataGrid grid={grid} label="People" selection />
    </>
  )
}
```

See the [grid controller guide](https://github.com/onyxia-js/onyxia/blob/main/src/data-grid/README.md#share-a-grid-with-custom-controls).

#### Limitations

- Subscriptions track top-level table state fields. Replace controlled arrays and objects when changing them.
- When passing a controller, set pagination and filter defaults in the hook.
