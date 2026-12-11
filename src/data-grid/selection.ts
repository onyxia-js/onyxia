import type { Row, RowData } from '@tanstack/table-core'
import { getCurrentGridRow } from 'onyxia/data-grid/current-row.js'
import type {
  GridClearSelectionOptions,
  GridRowSelection,
  GridSelection,
  GridTable,
} from 'onyxia/data-grid/index.js'

import type { dataGridFeatures } from 'onyxia/data-grid/model.js'

/** Gets selection across pages, including IDs whose rows are not loaded. */
export function getGridSelection<T extends RowData>(
  table: GridTable<T>,
): GridSelection<T> {
  const { rowSelection } = table.store.get()
  const ids = Object.keys(rowSelection).filter((id) => rowSelection[id])

  function clearIds(
    requestedIds: readonly string[],
    { ifUnchanged }: GridClearSelectionOptions = {},
  ) {
    if (!requestedIds.length) {
      return
    }

    table.setRowSelection((current) => {
      if (
        (ifUnchanged && current !== rowSelection) ||
        !requestedIds.some((id) => Object.hasOwn(current, id) && current[id])
      ) {
        return current
      }

      const next = { ...current }

      for (const id of requestedIds) {
        delete next[id]
      }

      return next
    })
  }

  return {
    ids,
    getDisplayedIds() {
      if (!ids.length) {
        return []
      }

      const remaining = new Set(ids)
      const displayed: string[] = []

      for (const { id } of displayedRows(table)) {
        if (remaining.delete(id)) {
          displayed.push(id)
        }
      }

      return displayed
    },
    getLoadedRows: () => table.getSelectedRowModel().flatRows,
    getUnloadedIds() {
      if (!ids.length) {
        return []
      }

      const loaded = table.getCoreRowModel().rowsById

      return ids.filter((id) => !Object.hasOwn(loaded, id))
    },
    clear: () => table.resetRowSelection(true),
    clearIds,
    clearDisplayed() {
      clearIds(displayedRows(table).map(({ id }) => id))
    },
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
      const current = getCurrentGridRow(row)

      if (current?.getCanSelect()) {
        current.toggleSelected(value)
      }
    },
  }
}

/** Selects or clears an inclusive range in displayed row order. Returns false when an endpoint is unavailable or no rows are eligible. */
export function setGridRowRangeSelected<T extends RowData>(
  table: GridTable<T>,
  anchorId: string,
  targetId: string,
  checked = true,
): boolean {
  const rows = displayedRows(table)

  const anchor = rows.findIndex((row) => row.id === anchorId)
  const target = rows.findIndex((row) => row.id === targetId)

  if (anchor < 0 || target < 0) {
    return false
  }

  return setGridSelectedRows(
    table,
    rows.slice(Math.min(anchor, target), Math.max(anchor, target) + 1),
    checked,
  )
}

function displayedRows<T extends RowData>(table: GridTable<T>) {
  return [
    ...table.getTopRows(),
    ...table.getCenterRows(),
    ...table.getBottomRows(),
  ]
}

export function setGridSelectedRows<T extends RowData>(
  table: GridTable<T>,
  rows: readonly Row<typeof dataGridFeatures, T>[],
  checked: boolean,
): boolean {
  const eligible = rows.filter(
    (row) => row.getCanSelect() && row.getCanMultiSelect(),
  )

  if (eligible.length === 0) {
    return false
  }

  table.setRowSelection((current) => {
    if (checked) {
      const selection = Object.fromEntries(
        eligible.map((row) => [row.id, true as const]),
      )

      return { ...current, ...selection }
    }

    const next = { ...current }

    for (const { id } of eligible) {
      delete next[id]
    }

    return next
  })

  return true
}
