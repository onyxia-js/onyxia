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

/** Behavior for an app-owned cell editor. */
export interface GridCellEditor<T> {
  /** The current edit, retained while its virtual row is unmounted. */
  edit: GridCellEdit<T> | null
  /** Starts or replaces the active edit. */
  begin: (draft: GridCellDraft<T>) => void
  /** Updates the active draft when it is not saving. */
  setValue: (value: T) => void
  /** Saves the active draft. Cancellation resolves false even if the handler keeps running. */
  commit: () => Promise<boolean>
  /** Discards the edit and aborts an in-flight save signal. */
  cancel: () => void
}

/** Keeps a single draft above the virtualized body and delegates persistence to the app. */
export function useGridCellEditor<T>(
  save: (draft: GridCellDraft<T>, signal: AbortSignal) => void | Promise<void>,
): GridCellEditor<T> {
  const [edit, setEdit] = useState<GridCellEdit<T> | null>(null)
  const current = useRef<GridCellEdit<T> | null>(null)
  const inFlight = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      const controller = inFlight.current

      inFlight.current = null
      controller?.abort()
    },
    [],
  )

  function update(next: GridCellEdit<T> | null) {
    current.current = next
    setEdit(next)
  }

  function stop(next: GridCellEdit<T> | null) {
    const controller = inFlight.current

    inFlight.current = null
    update(next)
    controller?.abort()
  }

  return {
    edit,
    begin: (draft) => stop({ ...draft, status: 'editing' }),
    cancel: () => stop(null),
    setValue(value) {
      const active = current.current

      if (!active || active.status === 'saving') {
        return
      }

      update({
        rowId: active.rowId,
        columnId: active.columnId,
        value,
        status: 'editing',
      })
    },
    async commit() {
      const active = current.current

      if (!active || active.status === 'saving') {
        return false
      }

      const { rowId, columnId, value } = active
      const draft = { rowId, columnId, value }
      const controller = new AbortController()
      const { signal } = controller
      let onAbort: (() => void) | undefined
      const canceled = new Promise<void>((resolve) => {
        onAbort = () => resolve()
        signal.addEventListener('abort', onAbort, { once: true })
      })

      inFlight.current = controller
      update({ ...draft, status: 'saving' })
      try {
        await Promise.race([save(draft, signal), canceled])
        if (inFlight.current !== controller) {
          return false
        }

        inFlight.current = null
        update(null)
        return true
      } catch (error) {
        if (inFlight.current === controller) {
          inFlight.current = null
          update({ ...draft, status: 'error', error })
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
