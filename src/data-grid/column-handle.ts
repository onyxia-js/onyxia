import type { RowData } from '@tanstack/table-core'
import { orderColumns } from '@tanstack/table-core/static-functions'
import { Gestures, useGesture } from 'one/gestures'
import { type KeyboardEvent, type PointerEvent, useRef } from 'react'
import { arrayMove, closestRow } from '../sortable-list/geometry.ts'
import type { GridTable } from './index.tsx'
import { useGridMessages } from './messages.ts'

type Commit = (delta: number, step: boolean) => void

/** Binds a caller-owned button to column resizing or reordering by mouse, touch, or keyboard. */
export function useGridColumnHandle<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
  action: 'resize' | 'reorder',
  direction: 'ltr' | 'rtl' = 'ltr',
) {
  const labels = useGridMessages()
  const column = table.getColumn(columnId)
  const disabled =
    !column ||
    column.columns.length > 0 ||
    !column.getIsVisible() ||
    (action === 'resize' && !column.getCanResize()) ||
    (action === 'reorder' &&
      Boolean(column.getIsPinned() || column.getIsGrouped()))

  const commit = useRef<Commit | undefined>(undefined)
  const mouse = useRef<{ id: number; x: number; commit: Commit } | null>(null)
  const capture = () => {
    if (disabled) {
      return undefined
    }

    const apply = captureColumn(table, column, action)

    return (delta: number, step: boolean) =>
      apply(direction === 'rtl' ? -delta : delta, step)
  }

  const ref = useGesture(
    disabled
      ? undefined
      : Gestures.pan({
          minDist: 6,
          maxPointers: 1,
          onStart: () => {
            if (!mouse.current) {
              commit.current = capture()
            }
          },
          onFinalize: (event, success) => {
            if (success && !disabled) {
              commit.current?.(event.translation.x, false)
            }

            commit.current = undefined
          },
        }),
  )

  function cancelPointer(event: PointerEvent<HTMLButtonElement>) {
    if (mouse.current?.id === event.pointerId) {
      mouse.current = null
    }
  }

  return {
    ref,
    disabled,
    'aria-label': labels.columnHandle(columnId, action),
    style: { touchAction: 'none' as const },
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.pointerType !== 'mouse' || event.button !== 0) {
        return
      }

      const apply = capture()

      if (!apply) {
        return
      }

      event.currentTarget.setPointerCapture(event.pointerId)
      commit.current = undefined
      mouse.current = { id: event.pointerId, x: event.clientX, commit: apply }
    },
    onPointerUp(event: PointerEvent<HTMLButtonElement>) {
      const active = mouse.current

      if (active?.id !== event.pointerId) {
        return
      }

      mouse.current = null

      const delta = event.clientX - active.x

      if (!disabled && Math.abs(delta) >= 6) {
        active.commit(delta, false)
      }
    },
    onLostPointerCapture: cancelPointer,
    onPointerCancel: cancelPointer,
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      if (event.key === 'Escape') {
        commit.current = undefined
        mouse.current = null
      }

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        capture()?.(event.key === 'ArrowLeft' ? -10 : 10, true)
      }
    },
  }
}

function movableColumns<T extends RowData>(table: GridTable<T>) {
  return table
    .getCenterVisibleLeafColumns()
    .filter((item) => !item.getIsGrouped())
}

function sizeBounds<T extends RowData>(
  table: GridTable<T>,
  column: NonNullable<ReturnType<GridTable<T>['getColumn']>>,
) {
  return {
    min: column.columnDef.minSize ?? table.options.defaultColumn?.minSize ?? 20,
    max:
      column.columnDef.maxSize ??
      table.options.defaultColumn?.maxSize ??
      Number.MAX_SAFE_INTEGER,
  }
}

/** Available actions for one column adjustment. An unavailable step is undefined. */
export interface GridColumnSteps {
  /** Narrows the column or moves it earlier in reading order. */
  decrease?: () => void
  /** Widens the column or moves it later in reading order. */
  increase?: () => void
}

/** Returns the allowed increment and decrement handlers for a visible leaf column. */
export function getGridColumnSteps<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
  action: 'resize' | 'reorder',
): GridColumnSteps {
  const column = table.getColumn(columnId)

  if (
    !column ||
    column.columns.length ||
    !column.getIsVisible() ||
    (action === 'resize' && !column.getCanResize())
  ) {
    return {}
  }

  const step = (delta: number) => () => {
    const current = table.getColumn(columnId)

    if (current?.getIsVisible()) {
      captureColumn(table, current, action)(delta, true)
    }
  }

  if (action === 'resize') {
    const width = column.getSize()
    const { min, max } = sizeBounds(table, column)

    return {
      decrease: width > min ? step(-10) : undefined,
      increase: width < max ? step(10) : undefined,
    }
  }

  const columns = movableColumns(table)
  const index = columns.findIndex((item) => item.id === columnId)

  return {
    decrease: index > 0 ? step(-1) : undefined,
    increase: index >= 0 && index < columns.length - 1 ? step(1) : undefined,
  }
}

function captureColumn<T extends RowData>(
  table: GridTable<T>,
  column: NonNullable<ReturnType<GridTable<T>['getColumn']>>,
  action: 'resize' | 'reorder',
): Commit {
  if (action === 'resize') {
    const width = column.getSize()

    return (delta, step) => {
      const current = table.getColumn(column.id)

      if (
        !Number.isFinite(delta) ||
        !current?.getCanResize() ||
        !current.getIsVisible() ||
        (!step && current.getSize() !== width)
      ) {
        return
      }

      const { min, max } = sizeBounds(table, current)
      const defaultWidth =
        current.columnDef.size ?? table.options.defaultColumn?.size ?? 150

      const clamp = (size: number) => Math.min(max, Math.max(min, size))

      table.setColumnSizing((old) => {
        const saved = old[column.id]
        const base = clamp(typeof saved === 'number' ? saved : defaultWidth)

        if (!step && base !== width) {
          return old
        }

        const next = clamp(base + delta)

        return next === base ? old : { ...old, [column.id]: next }
      })
    }
  }

  const columns = movableColumns(table)
  const ids = columns.map((item) => item.id)
  const from = ids.indexOf(column.id)
  let x = 0
  const centers = columns.map((item) => {
    const size = item.getSize()

    x += size
    return x - size / 2
  })

  return (delta, step) => {
    const current = movableColumns(table)
    const center = centers[from]

    if (
      center === undefined ||
      !Number.isFinite(delta) ||
      current.length !== ids.length ||
      current.some((item, index) => item.id !== ids[index])
    ) {
      return
    }

    const target = step
      ? undefined
      : ids[closestRow(centers, from, center + delta)]

    if (!step && (!target || target === column.id)) {
      return
    }

    const columns = table
      .getAllFlatColumns()
      .filter((item) => !item.columns.length)

    const schema = new Map(columns.map((item) => [item.id, item]))
    const movable = new Set(ids)

    table.setColumnOrder((pendingOrder) => {
      const ordered = new Set([...pendingOrder, ...schema.keys()])
      const leaves = [...ordered].flatMap((id) => {
        const item = schema.get(id)

        return item ? [item] : []
      })

      const order = orderColumns(table, leaves).map((item) => item.id)
      const visible = order.filter((id) => movable.has(id))
      const index = visible.indexOf(column.id)
      const destination = step ? visible[index + Math.sign(delta)] : target

      if (
        index < 0 ||
        !destination ||
        destination === column.id ||
        (!step && visible.some((id, position) => id !== ids[position]))
      ) {
        return pendingOrder
      }

      return arrayMove(
        order,
        order.indexOf(column.id),
        order.indexOf(destination),
      )
    })
  }
}
