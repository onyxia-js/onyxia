import type { RowData } from "@tanstack/table-core";
import type { GridTable } from "./index.tsx";

export function gridHeaderRows<T extends RowData>(table: GridTable<T>) {
  const groups = table.getHeaderGroups();
  if (!table.getIsSomeColumnsPinned()) {
    return groups.map(({ id, headers }) => ({
      id,
      headers: headers.map((header) => ({ header, pin: false as const })),
    }));
  }

  const regions = [
    { pin: "start", groups: table.getStartHeaderGroups() },
    { pin: false, groups: table.getCenterHeaderGroups() },
    { pin: "end", groups: table.getEndHeaderGroups() },
  ] as const;

  return groups.map(({ id }, index) => ({
    id,
    headers: regions.flatMap(({ pin, groups: regionGroups }) =>
      (regionGroups[index]?.headers ?? []).map((header) => ({ header, pin })),
    ),
  }));
}
