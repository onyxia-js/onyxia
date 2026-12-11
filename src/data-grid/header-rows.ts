import type { RowData } from '@tanstack/table-core'
import type { GridTable } from 'onyxia/data-grid/index.js'

export function gridHeaderRows<T extends RowData>(table: GridTable<T>) {
  const groups = table.getHeaderGroups()
  const regions = table.getIsSomeColumnsPinned()
    ? ([
        { pin: 'start', groups: table.getStartHeaderGroups() },
        { pin: false, groups: table.getCenterHeaderGroups() },
        { pin: 'end', groups: table.getEndHeaderGroups() },
      ] as const)
    : ([{ pin: false, groups }] as const)

  return groups.map(({ id }, index) => {
    let columnIndex = 1

    const headers = regions.flatMap(({ pin, groups: regionGroups }) =>
      (regionGroups[index]?.headers ?? []).map((header) => {
        const firstColumn = columnIndex

        columnIndex += header.colSpan
        return { header, pin, firstColumn }
      }),
    )

    return { id, headers }
  })
}
