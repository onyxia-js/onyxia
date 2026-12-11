import type { RowData } from '@tanstack/table-core'
import type { GridTable } from 'onyxia/data-grid/index.js'

export function getGridColumnSizeBounds<T extends RowData>(
  table: GridTable<T>,
  column: NonNullable<ReturnType<GridTable<T>['getColumn']>>,
) {
  return {
    min: column.columnDef.minSize ?? table.options.defaultColumn?.minSize ?? 20,
    max:
      column.columnDef.maxSize ??
      table.options.defaultColumn?.maxSize ??
      Number.MAX_SAFE_INTEGER,
  }
}
