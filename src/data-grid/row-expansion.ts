import type { Row, RowData } from '@tanstack/table-core'
import { getCurrentGridRow } from './current-row.ts'
import type { dataGridFeatures } from './model.ts'

/** State and actions for an expandable group or tree row. */
export interface GridRowExpansion {
  /** Whether the row's children are expanded. */
  expanded: boolean
  /** Number of immediate children currently loaded. */
  childCount: number
  /** Updates expansion through the table's state callback. */
  setExpanded: (expanded: boolean) => void
}

/** Reads expansion controls for a row, if the model allows it to expand. */
export function getGridRowExpansion<T extends RowData>(
  row: Row<typeof dataGridFeatures, T>,
): GridRowExpansion | undefined {
  if (!row.getCanExpand()) {
    return
  }

  return {
    expanded: row.getIsExpanded(),
    childCount: row.subRows.length,
    setExpanded(expanded) {
      const current = getCurrentGridRow(row)

      if (current?.getCanExpand()) {
        current.toggleExpanded(expanded)
      }
    },
  }
}
