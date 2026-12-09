import { useEffect, useRef, useState } from 'react'

/** Stable identity of a cell across filtering, sorting, and virtualization. */
export interface GridCellAddress {
  /** Row ID from the table's getRowId option. */
  rowId: string
  /** TanStack column ID. */
  columnId: string
}

/** Draft passed to an app-owned save handler. */
export interface GridCellDraft<T> extends GridCellAddress {
  /** Current draft value. */
  value: T
}

/** State of the active edit, or null when no cell is being edited. */
export type GridCellEdit<T> = GridCellDraft<T> &
  (
    | { /** The draft accepts changes. */ status: 'editing' }
    | { /** The save handler is in flight. */ status: 'saving' }
    | {
        /** The previous save failed. The draft remains editable. */
        status: 'error'
        /** Error thrown by the save handler. */
        error: unknown
      }
  )

/** Controls how a cell editor detects unsaved changes. */
export interface GridCellEditorOptions<T> {
  /** Compares the starting value and draft. Defaults to Object.is. */
  isEqual?: (baseline: T, draft: T) => boolean
}

/** Supplies a distinct starting value when an edit begins with a proposed value. */
export interface GridCellEditStart<T> {
  /** Value before the edit, such as the cell value before a paste. */
  baseline: T
}

/** Behavior for an app-owned cell editor. */
export interface GridCellEditor<T> {
  /** The current edit, retained while its virtual row is unmounted. */
  edit: GridCellEdit<T> | null
  /** Whether the active draft differs from its starting value. */
  dirty: boolean
  /** Starts or replaces the active edit. */
  begin: (draft: GridCellDraft<T>, start?: GridCellEditStart<T>) => void
  /** Updates the active draft when it is not saving. */
  setValue: (value: T) => void
  /** Saves the active draft. Cancellation resolves false even if the handler keeps running. */
  commit: () => Promise<boolean>
  /** Discards the edit and aborts an in-flight save signal. */
  cancel: () => void
}

/**
 * Keeps a single draft above the virtualized body and delegates persistence to the app.
 * The save handler receives the starting value so it can detect concurrent changes.
 *
 * @featured
 */
export function useGridCellEditor<T>(
  save: (
    draft: GridCellDraft<T>,
    signal: AbortSignal,
    baseline: T,
  ) => void | Promise<void>,
  { isEqual = Object.is }: GridCellEditorOptions<T> = {},
): GridCellEditor<T> {
  type ActiveEdit = { edit: GridCellEdit<T>; baseline: T }
  const [snapshot, setSnapshot] = useState<ActiveEdit | null>(null)
  const current = useRef<ActiveEdit | null>(null)
  const inFlight = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      const controller = inFlight.current

      inFlight.current = null
      controller?.abort()
    },
    [],
  )

  function update(next: ActiveEdit | null) {
    current.current = next
    setSnapshot(next)
  }

  function stop(next: ActiveEdit | null) {
    const controller = inFlight.current

    inFlight.current = null
    update(next)
    controller?.abort()
  }

  return {
    edit: snapshot?.edit ?? null,
    dirty:
      snapshot !== null && !isEqual(snapshot.baseline, snapshot.edit.value),
    begin(draft, start) {
      stop({
        edit: { ...draft, status: 'editing' },
        baseline: start ? start.baseline : draft.value,
      })
    },
    cancel: () => stop(null),
    setValue(value) {
      const active = current.current

      if (!active || active.edit.status === 'saving') {
        return
      }

      update({
        baseline: active.baseline,
        edit: {
          rowId: active.edit.rowId,
          columnId: active.edit.columnId,
          value,
          status: 'editing',
        },
      })
    },
    async commit() {
      const active = current.current

      if (!active || active.edit.status === 'saving') {
        return false
      }

      const { rowId, columnId, value } = active.edit
      const draft = { rowId, columnId, value }
      const controller = new AbortController()
      const { signal } = controller
      let onAbort: (() => void) | undefined
      const canceled = new Promise<void>((resolve) => {
        onAbort = () => resolve()
        signal.addEventListener('abort', onAbort, { once: true })
      })

      inFlight.current = controller
      update({
        baseline: active.baseline,
        edit: { ...draft, status: 'saving' },
      })

      try {
        await Promise.race([save(draft, signal, active.baseline), canceled])
        if (inFlight.current !== controller) {
          return false
        }

        inFlight.current = null
        update(null)
        return true
      } catch (error) {
        if (inFlight.current === controller) {
          inFlight.current = null
          update({
            baseline: active.baseline,
            edit: { ...draft, status: 'error', error },
          })
        }

        return false
      } finally {
        if (onAbort) {
          signal.removeEventListener('abort', onAbort)
        }
      }
    },
  }
}
