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
      if (row.getCanPin() && row.getIsPinned() !== position) {
        row.pin(position)
      }
    },
  }
}
