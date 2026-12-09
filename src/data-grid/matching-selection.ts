import type { RowSelectionState, Updater } from '@tanstack/table-core'

/** A view of loaded row selection when the app selects all matching records. */
export interface GridMatchingSelection {
  /** Selected loaded IDs, ready to pass to the table's rowSelection state. */
  rowSelection: RowSelectionState
  /** Converts a table selection update into exclusions, preserving unloaded exclusions. */
  updateExclusions: (update: Updater<RowSelectionState>) => ReadonlySet<string>
}

/** Projects an app-owned all-matching selection onto the loaded rows. */
export function getGridMatchingSelection(
  loadedIds: readonly string[],
  excludedIds: ReadonlySet<string>,
): GridMatchingSelection {
  const rowSelection = Object.fromEntries(
    loadedIds
      .filter((id) => !excludedIds.has(id))
      .map((id) => [id, true as const]),
  )

  return {
    rowSelection,
    updateExclusions(update) {
      const selected =
        typeof update === 'function' ? update(rowSelection) : update

      const next = new Set(excludedIds)

      for (const id of loadedIds) {
        if (Object.hasOwn(selected, id) && selected[id]) {
          next.delete(id)
        } else {
          next.add(id)
        }
      }

      return next
    },
  }
}
