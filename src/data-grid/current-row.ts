import type { Row, RowData } from '@tanstack/table-core'
import type { dataGridFeatures } from 'onyxia/data-grid/model.js'

export function getCurrentGridRow<T extends RowData>({
  table,
  id,
}: Row<typeof dataGridFeatures, T>):
  | Row<typeof dataGridFeatures, T>
  | undefined {
  return (
    table.getRowModel().rowsById[id] ?? table.getCoreRowModel().rowsById[id]
  )
}
