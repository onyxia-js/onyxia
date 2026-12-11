import { useMemo, useState } from 'react'

import type { GridPagination } from 'onyxia/data-grid/index.js'

/** Editable page destination and actions for custom pagination controls. */
export interface GridPageJumpDraft {
  /** Current input text, initialized from the displayed page. */
  text: string
  /** Whether at least two pages are known. */
  available: boolean
  /** Whether the input should be inactive. */
  disabled: boolean
  /** Whether nonempty draft text falls outside the valid page range. */
  invalid: boolean
  /** Whether the draft can navigate to a different page. */
  canJump: boolean
  /** Updates the draft text without navigating. */
  setText: (text: string) => void
  /** Navigates to the drafted page when available. */
  jump: () => void
  /** Restores the displayed page and reports whether there was a draft. */
  discard: () => boolean
}

/**
 * Edits and validates a one-based page destination before navigation.
 * A new page or page size discards the old draft. An unknown total disables jumping.
 */
export function useGridPageJumpDraft(
  paging: GridPagination,
): GridPageJumpDraft {
  const { page, pageSize, pageCount } = paging
  const available = pageCount !== undefined && pageCount > 1
  const disabled = paging.disabled || !available
  const base = useMemo(
    () => ({ page, pageSize, available }),
    [page, pageSize, available],
  )

  const [draft, setDraft] = useState<{ base: typeof base; text: string }>()
  const current = draft?.base === base ? draft : undefined
  const text = current?.text ?? String(page)
  const destination = Number(text)
  const inRange =
    available &&
    /^\d+$/.test(text) &&
    destination >= 1 &&
    destination <= pageCount

  const canJump = !disabled && inRange && paging.canGoToPage(destination)

  return {
    text,
    available,
    disabled,
    invalid: Boolean(current && text && !inRange),
    canJump,
    setText(text) {
      if (!disabled) {
        setDraft({ base, text })
      }
    },
    jump() {
      if (canJump) {
        paging.goToPage(destination)
      }
    },
    discard() {
      setDraft(undefined)
      return current !== undefined
    },
  }
}
