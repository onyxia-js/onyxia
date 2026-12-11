import { useMemo, useState } from 'react'

import type { GridColumnSettings } from 'onyxia/data-grid/index.js'

/** Input state and actions for a custom column width editor. */
export interface GridColumnWidthDraft {
  /** Draft text, or the current width when there is no draft. */
  text: string
  /** Whether the column accepts width changes. */
  editable: boolean
  /** Whether the draft is empty or does not contain a finite number. */
  invalid: boolean
  /** Whether a width has been entered and can be applied. */
  canApply: boolean
  /** Edits the width text without resizing the column. */
  setText: (text: string) => void
  /** Applies the draft using the column's current sizing bounds. */
  apply: () => void
  /** Cancels the draft and reports whether there was one to cancel. */
  discard: () => boolean
}

/**
 * Edits a column width before applying it through the grid settings binding.
 * A change to the column, its current width, or whether it can resize resets the draft.
 */
export function useGridColumnWidthDraft(
  columnId: string,
  { width, setWidth }: Pick<GridColumnSettings, 'width' | 'setWidth'>,
): GridColumnWidthDraft {
  const editable = setWidth !== undefined
  const base = useMemo(
    () => ({ columnId, width, editable }),
    [columnId, width, editable],
  )

  const [draft, setDraft] = useState<{ base: typeof base; text: string }>()
  const pending = draft?.base === base ? draft.text : undefined
  const proposed = pending?.trim() ? Number(pending) : NaN
  const valid = Number.isFinite(proposed)
  const canApply = editable && valid

  return {
    text: pending ?? String(width),
    editable,
    invalid: pending !== undefined && !valid,
    canApply,
    setText(text) {
      if (editable) {
        setDraft({ base, text })
      }
    },
    apply() {
      if (canApply) {
        setWidth(proposed)
        setDraft(undefined)
      }
    },
    discard() {
      setDraft(undefined)
      return pending !== undefined
    },
  }
}
