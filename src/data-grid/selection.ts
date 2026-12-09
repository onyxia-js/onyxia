import type { Row, RowData } from '@tanstack/table-core'
import type { GridRowSelection, GridSelection, GridTable } from './index.tsx'
import type { dataGridFeatures } from './model.ts'

/** Gets selection across pages, including IDs whose rows are not loaded. */
export function getGridSelection<T extends RowData>(
  table: GridTable<T>,
): GridSelection<T> {
  const { rowSelection } = table.store.get()

  return {
    ids: Object.keys(rowSelection).filter((id) => rowSelection[id]),
    getLoadedRows: () => table.getSelectedRowModel().flatRows,
    clear: () => table.resetRowSelection(true),
  }
}

/** Gets selection controls for a row, including mixed state for descendants. */
export function getGridRowSelection<T extends RowData>(
  row: Row<typeof dataGridFeatures, T>,
): GridRowSelection {
  const checked = row.getIsSelected()

  return {
    checked,
    indeterminate: !checked && row.getIsSomeSelected(),
    disabled: !row.getCanSelect(),
    setChecked(value) {
      if (row.getCanSelect()) {
        row.toggleSelected(value)
      }
    },
  }
}
