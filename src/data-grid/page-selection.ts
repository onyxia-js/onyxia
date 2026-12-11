import type { RowData } from '@tanstack/table-core'
import type { GridTable } from 'onyxia/data-grid/index.js'
import { setGridSelectedRows } from 'onyxia/data-grid/selection.js'

/** Bindings for a checkbox that selects only eligible rows on the current page. */
export interface GridPageSelection {
  /** Every eligible row on this page is selected. */
  checked: boolean
  /** At least one eligible row is selected, with other eligible rows unselected. */
  indeterminate: boolean
  /** The page contains no rows eligible for bulk selection. */
  disabled: boolean
  /** Selects or deselects eligible IDs on the page present when called. */
  setChecked: (checked: boolean) => void
}

/** Reads or changes page selection without traversing descendants outside the page. */
export function getGridPageSelection<T extends RowData>(
  table: GridTable<T>,
): GridPageSelection {
  const rows = table
    .getRowModel()
    .rows.filter((row) => row.getCanSelect() && row.getCanMultiSelect())

  const selected = rows.filter((row) => row.getIsSelected()).length

  return {
    checked: rows.length > 0 && selected === rows.length,
    indeterminate: selected > 0 && selected < rows.length,
    disabled: rows.length === 0,
    setChecked(checked) {
      setGridSelectedRows(table, table.getRowModel().rows, checked)
    },
  }
}
