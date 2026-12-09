---
hype: 100
---

### Virtualized data grid

A customizable grid for large local and server-backed datasets, with row and column virtualization, pagination and incremental loading, and expandable trees.

- Find records with search, typed filters, facets, and multi-column sorting.
- Navigate by keyboard, select rows or ranges across pages, run row and bulk actions, and edit cells inline.
- Pin and reorder rows, customize column layouts, and restore saved views.
- Copy cell values or export displayed, selected, or filtered records to CSV.

```tsx
import { DataGrid } from "onyxia/data-grid";

export function PeopleGrid() {
  return (
    <DataGrid
      label="People"
      height={320}
      search
      selection
      options={{
        data: [{ id: "ada", name: "Ada" }],
        columns: [{ accessorKey: "name", header: "Name" }],
        getRowId: (person) => person.id,
      }}
    />
  );
}
```

See the [data-grid usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/data-grid/README.md).
