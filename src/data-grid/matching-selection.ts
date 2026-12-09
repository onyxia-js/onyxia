import type { RowSelectionState, Updater } from '@tanstack/table-core'

/** A view of loaded row selection when the app selects all matching records. */
export interface GridMatchingSelection {
  /** Selected loaded IDs, ready to pass to the table's rowSelection state. */
  rowSelection: RowSelectionState
  /** Converts a table selection update into exclusions. Preserves unloaded exclusions and returns the original set when unchanged. */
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

      let next: Set<string> | undefined

      for (const id of loadedIds) {
        const excluded = !(Object.hasOwn(selected, id) && selected[id])

        if (excluded === excludedIds.has(id)) {
          continue
        }

        next ??= new Set(excludedIds)
        if (excluded) {
          next.add(id)
        } else {
          next.delete(id)
        }
      }

      return next ?? excludedIds
    },
  }
}
