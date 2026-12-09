import type { RowData } from '@tanstack/table-core'
import type { GridColumnSettings, GridTable } from './index.tsx'

/** Reads visibility, grouping, and logical pinning controls for a column. */
export function getGridColumnSettings<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
): GridColumnSettings | undefined {
  const readColumn = () => table.getColumn(columnId)
  const column = readColumn()

  if (!column) {
    return
  }

  return {
    visible: column.getIsVisible(),
    grouped: column.getIsGrouped(),
    pinned: column.getIsPinned(),
    setVisible: column.getCanHide()
      ? (visible) => {
          const current = readColumn()

          if (current?.getCanHide()) {
            current.toggleVisibility(visible)
          }
        }
      : undefined,
    toggleGrouping: column.getCanGroup()
      ? () => {
          const current = readColumn()

          if (current?.getCanGroup()) {
            current.toggleGrouping()
          }
        }
      : undefined,
    setPinned: column.getCanPin()
      ? (position) => {
          const current = readColumn()

          if (current?.getCanPin()) {
            current.pin(position)
          }
        }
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
