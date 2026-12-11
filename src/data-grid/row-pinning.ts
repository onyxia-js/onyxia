import type { Row, RowData, RowPinningState } from '@tanstack/table-core'
import { getCurrentGridRow } from 'onyxia/data-grid/current-row.js'
import type { GridRowPinning, GridTable } from 'onyxia/data-grid/index.js'
import type { dataGridFeatures } from 'onyxia/data-grid/model.js'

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
      const current = getCurrentGridRow(row)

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

/** Versioned snapshot of the ordered row IDs pinned to each edge. */
export interface SavedGridRowPinning {
  /** Snapshot format version. */
  version: 1
  /** Rows pinned above the scrolling body. */
  top: string[]
  /** Rows pinned below the scrolling body. */
  bottom: string[]
}

/** Captures pinned row IDs and edge order for app-owned persistence. */
export function captureGridRowPinning<T extends RowData>(
  table: GridTable<T>,
): SavedGridRowPinning {
  const { top, bottom } = table.store.get().rowPinning

  return { version: 1, top: [...top], bottom: [...bottom] }
}

/**
 * Resolves pins against current loaded records and groups.
 * Skips missing and restricted IDs. If an ID appears twice, the first top-to-bottom occurrence wins.
 */
export function resolveGridRowPinning<T extends RowData>(
  table: GridTable<T>,
  saved: unknown,
): RowPinningState | undefined {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
    return
  }

  const { version, top, bottom } = saved as Record<string, unknown>

  if (version !== 1 || !Array.isArray(top) || !Array.isArray(bottom)) {
    return
  }

  const loaded = table.getCoreRowModel().rowsById
  const results = table.getPreExpandedRowModel().rowsById
  const seen = new Set<string>()

  function resolve(ids: readonly unknown[]) {
    const eligible: string[] = []

    for (const id of ids) {
      if (typeof id !== 'string' || seen.has(id)) {
        continue
      }

      const row = Object.hasOwn(results, id)
        ? results[id]
        : Object.hasOwn(loaded, id)
          ? loaded[id]
          : undefined

      if (row?.getCanPin()) {
        seen.add(id)
        eligible.push(id)
      }
    }

    return eligible
  }

  return { top: resolve(top), bottom: resolve(bottom) }
}
