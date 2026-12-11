import type { Row, RowData } from '@tanstack/table-core'
import { getCurrentGridRow } from 'onyxia/data-grid/current-row.js'
import type { GridTable } from 'onyxia/data-grid/index.js'
import type { dataGridFeatures } from 'onyxia/data-grid/model.js'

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

/**
 * Requests expansion of a loaded row's ancestors in the current results.
 * Returns false if the row is unavailable or a collapsed ancestor cannot expand.
 */
export function expandGridRowAncestors<T extends RowData>(
  table: GridTable<T>,
  rowId: string,
): boolean {
  const { rowsById } = table.getPreExpandedRowModel()

  if (!Object.hasOwn(rowsById, rowId)) {
    return false
  }

  const ancestors = rowsById[rowId].getParentRows()

  if (ancestors.some((row) => !row.getIsExpanded() && !row.getCanExpand())) {
    return false
  }

  if (ancestors.length > 0) {
    table.setExpanded((current) => {
      if (current === true) {
        return current
      }

      const pending = ancestors.filter(
        (row) => !Object.hasOwn(current, row.id) || !current[row.id],
      )

      if (!pending.length || pending.some((row) => !row.getCanExpand())) {
        return current
      }

      return {
        ...current,
        ...Object.fromEntries(pending.map(({ id }) => [id, true])),
      }
    })
  }

  return true
}

/** Versioned expansion preferences for an app-owned saved tree or grouped view. */
export interface SavedGridExpansion {
  /** Snapshot format version. */
  version: 1
  /** IDs of loaded expandable rows that were open when captured. */
  rowIds: string[]
}

/** Captures open branches in the current results, including descendants inside a closed branch. */
export function captureGridExpansion<T extends RowData>(
  table: GridTable<T>,
): SavedGridExpansion {
  const rows = table.getPreExpandedRowModel().flatRows

  return {
    version: 1,
    rowIds: rows
      .filter((row) => row.getCanExpand() && row.getIsExpanded())
      .map((row) => row.id),
  }
}

/**
 * Resolves saved expansion against the current filtered or grouped model.
 * Skips missing and ineligible IDs and leaves the table unchanged.
 */
export function resolveGridExpansion<T extends RowData>(
  table: GridTable<T>,
  saved: unknown,
): Record<string, boolean> | undefined {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
    return
  }

  const snapshot = saved as Record<string, unknown>

  if (snapshot.version !== 1 || !Array.isArray(snapshot.rowIds)) {
    return
  }

  const { rowsById } = table.getPreExpandedRowModel()
  const entries = snapshot.rowIds.flatMap((id) =>
    typeof id === 'string' &&
    Object.hasOwn(rowsById, id) &&
    rowsById[id].getCanExpand()
      ? [[id, true] as const]
      : [],
  )

  return Object.fromEntries(entries)
}
