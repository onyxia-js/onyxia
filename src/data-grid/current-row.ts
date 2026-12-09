import type { Row, RowData } from '@tanstack/table-core'
import type { dataGridFeatures } from './model.ts'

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
