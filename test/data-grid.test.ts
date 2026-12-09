import { expect, test } from "bun:test";
import {
  createGridTable,
  type DataGridOptions,
} from "../src/data-grid/model.ts";

const data = [
  { id: "a", name: "Ada", team: "Design", points: 2 },
  { id: "b", name: "Bob", team: "Design", points: 3 },
  { id: "c", name: "Cas", team: "Ops", points: 7 },
];
type Person = (typeof data)[number];
const options: DataGridOptions<Person> = {
  data,
  getRowId: (row) => row.id,
  columns: [
    { accessorKey: "name" },
    { accessorKey: "team" },
    { accessorKey: "points", aggregationFn: "sum" },
  ],
};

test("controlled sorting waits for the owner and page selection preserves stable IDs", () => {
  let sorting: { id: string; desc: boolean }[] = [];
  const table = createGridTable({
    ...options,
    initialState: { pagination: { pageIndex: 0, pageSize: 1 } },
    state: { sorting },
    onSortingChange: (update) => {
      sorting = typeof update === "function" ? update(sorting) : update;
    },
  });
  table.toggleAllPageRowsSelected(true);
  table.setSorting([{ id: "points", desc: true }]);
  expect(table.getRowModel().rows[0]?.id).toBe("a");
  table.setOptions((prev) => ({ ...prev, state: { sorting } }));
  expect(table.getRowModel().rows[0]?.id).toBe("c");
  table.toggleAllPageRowsSelected(true);
  expect(table.store.get().rowSelection).toEqual({ a: true, c: true });
  table.toggleAllPageRowsSelected(false);
  expect(table.store.get().rowSelection).toEqual({ a: true });
});

test("grouping aggregates before expansion and preserves the aligned pinned leaf order", () => {
  const table = createGridTable(options);
  table.setGrouping(["team"]);
  const [group] = table.getRowModel().rows;
  if (!group) throw new Error("Expected a grouped row");
  expect(group.getValue("points")).toBe(5);
  expect(table.getRowModel().rows).toHaveLength(2);
  group.toggleExpanded();
  expect(table.getRowModel().rows).toHaveLength(4);
  table.getColumn("points")?.pin("start");
  table.getColumn("name")?.toggleVisibility(false);
  const headers = table
    .getHeaderGroups()
    .at(-1)
    ?.headers.map((header) => header.column.id);
  const [row] = table.getRowModel().rows;
  if (!row) throw new Error("Expected a displayed row");
  const cells = [
    ...row.getStartVisibleCells(),
    ...row.getCenterVisibleCells(),
    ...row.getEndVisibleCells(),
  ];
  expect(headers).toEqual(["points", "team"]);
  expect(cells.map((cell) => cell.column.id)).toEqual(headers);
});
