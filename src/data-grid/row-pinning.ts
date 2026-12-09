import type { Row, RowData } from '@tanstack/table-core'
import type { GridRowPinning } from './index.tsx'
import type { dataGridFeatures } from './model.ts'

/** Reads row pinning controls when the model allows pinning. */
export function getGridRowPinning<T extends RowData>(
  row: Row<typeof dataGridFeatures, T>,
): GridRowPinning | undefined {
  if (!row.getCanPin()) {
    return
  }

  return {
    position: row.getIsPinned(),
    setPosition(position) {
      const { table, id } = row
      const current =
        table.getRowModel().rowsById[id] ?? table.getCoreRowModel().rowsById[id]

      if (!current?.getCanPin()) {
        return
      }

      table.setRowPinning((previous) => {
        const edge = previous.top.includes(id)
          ? 'top'
          : previous.bottom.includes(id)
            ? 'bottom'
            : false

        if (edge === position) {
          return previous
        }

        const next = {
          top: previous.top.filter((pinned) => pinned !== id),
          bottom: previous.bottom.filter((pinned) => pinned !== id),
        }

        if (position) {
          next[position].push(id)
        }

        return next
      })
    },
  }
}
