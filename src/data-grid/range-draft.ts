import { createContext, useContext, useId, useLayoutEffect, useMemo, useState } from 'react'

import { parseGridDateRange } from 'onyxia/data-grid/date-range.js'

type FilterDrafts = {
  resetKey: object
  setPending: (id: string, pending: boolean) => void
}

export const ColumnFilterDraftContext = createContext<FilterDrafts | undefined>(undefined)

/** Editable bounds and shared actions for a column range filter. */
export interface GridRangeDraft {
  /** Text for the lower bound. */
  min: string
  /** Text for the upper bound. */
  max: string
  /** Whether the current text differs from the applied bounds. */
  changed: boolean
  /** Whether a bound is invalid or the lower bound exceeds the upper bound. */
  invalid: boolean
  /** Updates the lower bound without applying the filter. */
  setMin: (text: string) => void
  /** Updates the upper bound without applying the filter. */
  setMax: (text: string) => void
  /** Applies a valid changed range. Returns whether it was applied. */
  apply: () => boolean
  /** Discards the draft. Returns whether a draft was present. */
  discard: () => boolean
}

/**
 * Edits a number or calendar-date range before applying it.
 * Pass columnFilterDrafts from useGridFilterDrafts in a custom grid.
 * Inside DataGrid the draft participates in pending notifications and filter resets.
 */
export function useGridRangeDraft(
  value: unknown,
  setValue: (value: unknown) => void,
  kind: 'number' | 'date',
  drafts?: FilterDrafts,
): GridRangeDraft {
  const draftId = useId()
  const context = useContext(ColumnFilterDraftContext)
  const { resetKey, setPending } = drafts ?? context ?? {}
  const min = Array.isArray(value) ? String(value[0] ?? '') : ''
  const max = Array.isArray(value) ? String(value[1] ?? '') : ''
  const base = useMemo(() => ({ min, max }), [min, max, resetKey, kind])

  const [draft, setDraft] = useState<{
    base: typeof base
    min: string
    max: string
  }>()

  const current = draft?.base === base ? draft : undefined

  const minText = current?.min ?? min
  const maxText = current?.max ?? max
  const range =
    kind === 'date' ? parseGridDateRange(minText, maxText) : parseNumberRange(minText, maxText)

  const invalid = range === undefined
  const changed = minText !== min || maxText !== max

  useLayoutEffect(() => {
    if (!changed || !setPending) {
      return
    }

    setPending(draftId, true)
    return () => setPending(draftId, false)
  }, [changed, draftId, setPending])

  function apply() {
    if (!changed || !range) {
      return false
    }

    setValue(range[0] === null && range[1] === null ? undefined : range)
    setDraft(undefined)
    return true
  }

  function edit(bound: 'min' | 'max', text: string) {
    setDraft((previous) => {
      const existing = previous?.base === base ? previous : base

      return {
        base,
        min: existing.min,
        max: existing.max,
        [bound]: text,
      }
    })
  }

  return {
    min: minText,
    max: maxText,
    changed,
    invalid,
    setMin: (text) => edit('min', text),
    setMax: (text) => edit('max', text),
    apply,
    discard() {
      setDraft(undefined)
      return current !== undefined
    },
  }
}

function parseNumberRange(start: string, end: string) {
  const lower = start.trim() ? Number(start) : null
  const upper = end.trim() ? Number(end) : null

  if (
    (lower !== null && !Number.isFinite(lower)) ||
    (upper !== null && !Number.isFinite(upper)) ||
    (lower !== null && upper !== null && lower > upper)
  ) {
    return
  }

  return [lower, upper] as const
}
