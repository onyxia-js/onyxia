import type { RowData } from '@tanstack/table-core'
import type { GridColumnSettings, GridTable } from './index.tsx'

/** Reads visibility, grouping, logical pinning, and width reset controls for a column. */
export function getGridColumnSettings<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
): GridColumnSettings | undefined {
  const readColumn = () => table.getColumn(columnId)
  const column = readColumn()

  if (!column) {
    return
  }

  const initialSizing = table.initialState.columnSizing
  const initialWidth = Object.hasOwn(initialSizing, columnId)
    ? initialSizing[columnId]
    : undefined

  const sizing = table.store.get().columnSizing
  const widthOverride = Object.hasOwn(sizing, columnId)
    ? sizing[columnId]
    : undefined

  return {
    visible: column.getIsVisible(),
    grouped: column.getIsGrouped(),
    pinned: column.getIsPinned(),
    resetWidth:
      column.getCanResize() && !Object.is(widthOverride, initialWidth)
        ? () => {
            if (!readColumn()?.getCanResize()) {
              return
            }

            table.setColumnSizing((current) => {
              if (initialWidth !== undefined) {
                return current[columnId] === initialWidth
                  ? current
                  : { ...current, [columnId]: initialWidth }
              }

              if (!Object.hasOwn(current, columnId)) {
                return current
              }

              const next = { ...current }

              delete next[columnId]
              return next
            })
          }
        : undefined,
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
