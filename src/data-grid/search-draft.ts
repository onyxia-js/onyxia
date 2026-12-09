import { useCallback, useLayoutEffect, useRef, useState } from 'react'

/** Text and actions for a search input whose applied value may lag behind typing. */
export interface GridSearchDraft {
  /** Text to show in the input. */
  text: string
  /** Whether uncommitted text differs from the applied value. */
  pending: boolean
  /** Updates the input. Pass true while composing text to defer applying it. */
  setText: (text: string, composing?: boolean) => void
  /** Applies pending text immediately unless it is still being composed. */
  flush: () => void
  /** Discards pending text and cancels its timer. */
  cancel: () => void
}

type Draft = {
  base: string
  resetKey: string | number | undefined
  text: string
  composing: boolean
}

/**
 * Keeps a search draft ahead of its applied value and debounces commits without rendering an input.
 * Change `resetKey` when a query replacement should discard a draft even if the applied text is unchanged.
 */
export function useGridSearchDraft(
  value: string,
  onApply: (text: string) => void,
  delayMs = 0,
  resetKey?: string | number,
): GridSearchDraft {
  const [draft, setDraft] = useState<Draft>()
  const apply = useRef(onApply)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const current =
    draft?.base === value && Object.is(draft.resetKey, resetKey)
      ? draft
      : undefined

  const delay = Number.isFinite(delayMs)
    ? Math.min(2_147_483_647, Math.max(0, delayMs))
    : 0

  useLayoutEffect(() => {
    apply.current = onApply
  }, [onApply])

  useLayoutEffect(() => {
    if (draft && !current) {
      setDraft(undefined)
    }
  }, [draft, current])

  useLayoutEffect(() => {
    if (!current || current.composing) {
      return
    }

    const handle = setTimeout(() => {
      setDraft(undefined)
      if (current.text !== value) {
        apply.current(current.text)
      }
    }, delay)

    timer.current = handle
    return () => clearTimeout(handle)
  }, [current, delay, value])

  const cancel = useCallback(() => {
    clearTimeout(timer.current)
    setDraft(undefined)
  }, [])

  return {
    text: current?.text ?? value,
    pending: current !== undefined && current.text !== value,
    setText(text, composing = false) {
      clearTimeout(timer.current)

      if (composing || (delay > 0 && text !== value)) {
        setDraft({ base: value, resetKey, text, composing })
      } else {
        setDraft(undefined)
        if (text !== value) {
          apply.current(text)
        }
      }
    },
    flush() {
      if (current && !current.composing) {
        clearTimeout(timer.current)
        setDraft(undefined)
        if (current.text !== value) {
          apply.current(current.text)
        }
      }
    },
    cancel,
  }
}
