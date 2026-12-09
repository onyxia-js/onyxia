import type { RowData } from '@tanstack/table-core'
import type { GridColumnSettings, GridTable } from './index.tsx'

/** Reads visibility, grouping, and logical pinning controls for a column. */
export function getGridColumnSettings<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
): GridColumnSettings | undefined {
  const column = table.getColumn(columnId)

  if (!column) {
    return
  }

  return {
    visible: column.getIsVisible(),
    grouped: column.getIsGrouped(),
    pinned: column.getIsPinned(),
    setVisible: column.getCanHide()
      ? (visible) => column.toggleVisibility(visible)
      : undefined,
    toggleGrouping: column.getCanGroup()
      ? () => column.toggleGrouping()
      : undefined,
    setPinned: column.getCanPin()
      ? (position) => column.pin(position)
      : undefined,
  }
}

/** Restores initial order, visibility, sizing, pinning, and grouping. */
export function resetGridColumnSettings<T extends RowData>(
  table: GridTable<T>,
) {
  table.resetColumnOrder()
  table.resetColumnVisibility()
  table.resetColumnSizing()
  table.resetColumnPinning()
  table.resetGrouping()
}
