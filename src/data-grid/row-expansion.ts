import type { Row, RowData } from '@tanstack/table-core'
import { getCurrentGridRow } from './current-row.ts'
import type { GridTable } from './index.tsx'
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

/** State and actions for bulk expansion in a grouped grid or treegrid. */
export interface GridExpansionControls {
  /** At least one loaded expandable row is collapsed. */
  canExpand: boolean
  /** Whether TanStack has expanded rows to collapse. */
  canCollapse: boolean
  /** Sets TanStack's all-expanded state when expandable rows remain. */
  expandAll: () => void
  /** Clears TanStack's expansion state. */
  collapseAll: () => void
}

/** Gets the shared bulk expansion actions without rendering UI. */
export function getGridExpansionControls<T extends RowData>(
  table: GridTable<T>,
): GridExpansionControls {
  const rows = table.getPreExpandedRowModel().flatRows

  return {
    canExpand: rows.some((row) => row.getCanExpand() && !row.getIsExpanded()),
    canCollapse: table.getIsSomeRowsExpanded(),
    expandAll() {
      if (table.getCanSomeRowsExpand()) {
        table.toggleAllRowsExpanded(true)
      }
    },
    collapseAll() {
      table.toggleAllRowsExpanded(false)
    },
  }
}
