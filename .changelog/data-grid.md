---
hype: 100
---

### Virtualized data grid

Use `DataGrid` to render a virtualized One grid with search, sorting, and row selection. Stable row IDs keep selection attached to the same rows when their order changes.

```tsx
import { DataGrid } from "onyxia/data-grid";

<DataGrid
  label="People"
  height={320}
  search
  selection
  options={{
    data: people,
    columns: [{ accessorKey: "name", header: "Name" }],
    getRowId: (person) => person.id,
    state: { sorting, rowSelection },
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
  }}
/>;
```

Use `useGridTable` to render the processed rows with your own UI.

```tsx
import { useGridTable } from "onyxia/data-grid";

const table = useGridTable(options);
const rows = table.getRowModel().rows;
```

See the [data grid usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/data-grid/README.md) for pagination, grouping, and column controls.
