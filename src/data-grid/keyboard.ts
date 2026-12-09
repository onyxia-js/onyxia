import type { VirtualListHandle } from 'one'
import {
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  useLayoutEffect,
  useRef,
} from 'react'

export const selectionKeyboardColumn = -1
export const actionsKeyboardColumn = -2
export type GridKeyboardColumn =
  | string
  | typeof selectionKeyboardColumn
  | typeof actionsKeyboardColumn

const cellControls =
  'button, input, select, textarea, a[href], [tabindex], [contenteditable]'

function focusControl(control: Element) {
  if (
    control.hasAttribute('disabled') ||
    control.getAttribute('aria-disabled') === 'true' ||
    Number(control.getAttribute('tabindex')) < 0
  ) {
    return false
  }

  control.focus()
  return control.ownerDocument.activeElement === control
}

function focusCellControl(cell: HTMLDivElement) {
  for (const control of cell.querySelectorAll(cellControls)) {
    if (focusControl(control)) {
      return true
    }
  }

  return false
}

export function useGridKeyboard(
  enabled: boolean,
  direction: 'ltr' | 'rtl',
  top: readonly { id: string }[],
  center: readonly { id: string }[],
  bottom: readonly { id: string }[],
  columns: readonly GridKeyboardColumn[],
  list: RefObject<VirtualListHandle | null>,
  revealColumn: (column: GridKeyboardColumn) => void,
  retainColumn?: (column: string | undefined) => void,
) {
  const gridRef = useRef<HTMLDivElement | null>(null)
  const beforeGrid = useRef<HTMLSpanElement | null>(null)
  const afterGrid = useRef<HTMLSpanElement | null>(null)
  const focusedCell = useRef<string | null>(null)
  const canRestoreFocus = useRef<
    (row: string, column: GridKeyboardColumn) => boolean
  >(() => false)

  const nodes = useRef(new Map<string, HTMLDivElement>())
  const pending = useRef<string | null>(null)
  const lastCell = useRef<{ row: string; column: GridKeyboardColumn } | null>(
    null,
  )

  const rowsPerPage = useRef(1)
  const rows = enabled ? [...top, ...center, ...bottom] : []
  const keyFor = (row: string, column: GridKeyboardColumn) =>
    JSON.stringify([row, column])

  useLayoutEffect(() => {
    canRestoreFocus.current = (row, column) =>
      enabled &&
      (!columns.includes(column) || !rows.some((item) => item.id === row))
  })

  function focusCell(node: HTMLDivElement, columnId: GridKeyboardColumn) {
    node.focus()
    revealColumn(columnId)
  }

  function focusAt(rowIndex: number, columnIndex: number) {
    const row = rows[rowIndex]
    const column = columns[columnIndex]

    if (!row || column === undefined) {
      return false
    }

    const id = keyFor(row.id, column)
    const node = nodes.current.get(id)

    pending.current = null
    if (node) {
      focusCell(node, column)
    } else {
      pending.current = id
      retainColumn?.(typeof column === 'string' ? column : undefined)
      if (retainColumn) {
        revealColumn(column)
      }

      if (
        rowIndex >= top.length &&
        rowIndex < top.length + center.length &&
        (row.id !== lastCell.current?.row ||
          !nodes.current.has(keyFor(row.id, lastCell.current.column)))
      ) {
        list.current?.scrollToIndex({
          index: rowIndex - top.length,
          animated: false,
        })
      }
    }

    return true
  }

  function tabFromCell(event: KeyboardEvent<HTMLDivElement>) {
    const cell = event.currentTarget
    const row = cell.closest('[data-grid-body-row]')

    if (!row) {
      return
    }

    const controls = [...row.querySelectorAll(cellControls)]
    const focused = controls.indexOf(event.target as Element)
    const current = focused < 0 ? controls.indexOf(cell) : focused
    const direction = event.shiftKey ? -1 : 1

    for (
      let index = current + direction;
      index >= 0 && index < controls.length;
      index += direction
    ) {
      const control = controls[index]

      if (control && focusControl(control)) {
        event.preventDefault()
        return
      }
    }

    // Start the platform's normal Tab traversal outside the grid.
    const boundary = event.shiftKey ? beforeGrid.current : afterGrid.current

    boundary?.focus({ preventScroll: true })
  }

  return {
    gridRef,
    beforeGrid,
    afterGrid,
    focus(rowId: string, columnId: string) {
      return focusAt(
        rows.findIndex((row) => row.id === rowId),
        columns.indexOf(columnId),
      )
    },
    enter(event: KeyboardEvent<HTMLDivElement>) {
      if (
        event.target !== event.currentTarget ||
        (event.key !== 'Enter' && event.key !== 'ArrowDown')
      ) {
        return
      }

      event.preventDefault()

      const previous = lastCell.current
      const rowIndex = previous
        ? rows.findIndex((item) => item.id === previous.row)
        : -1

      const columnIndex = previous ? columns.indexOf(previous.column) : -1

      if (rowIndex >= 0 && columnIndex >= 0) {
        focusAt(rowIndex, columnIndex)
      } else {
        focusAt(0, 0)
      }
    },
    leave(event: FocusEvent<HTMLDivElement>) {
      if (event.relatedTarget) {
        focusedCell.current = null
      } else {
        const previous = focusedCell.current
        const target = event.target
        const grid = event.currentTarget

        queueMicrotask(() => {
          if (
            focusedCell.current === previous &&
            grid.contains(target) &&
            !grid.contains(grid.ownerDocument.activeElement)
          ) {
            focusedCell.current = null
          }
        })
      }

      if (
        event.relatedTarget &&
        !event.currentTarget.contains(event.relatedTarget)
      ) {
        pending.current = null
        retainColumn?.(undefined)
      }
    },
    rangeChanged({ first, end }: { first: number; end: number }) {
      rowsPerPage.current = Math.max(1, end - first)
    },
    cell(
      row: string,
      column: GridKeyboardColumn,
      select?: (range: boolean) => void,
      activate?: () => void,
    ) {
      if (!enabled) {
        return retainColumn
          ? {
              onFocus: () =>
                retainColumn(typeof column === 'string' ? column : undefined),
            }
          : {}
      }

      const id = keyFor(row, column)

      return {
        tabIndex: -1,
        'aria-keyshortcuts': [
          'F2',
          select && 'Space Shift+Space',
          activate && 'Enter',
        ]
          .filter(Boolean)
          .join(' '),
        ref(node: HTMLDivElement | null) {
          if (!node) {
            if (focusedCell.current === id) {
              // VirtualList may unmount a row in a commit of its own.
              queueMicrotask(() => {
                const grid = gridRef.current

                if (
                  grid &&
                  focusedCell.current === id &&
                  grid.ownerDocument.activeElement ===
                    grid.ownerDocument.body &&
                  canRestoreFocus.current(row, column)
                ) {
                  focusedCell.current = null
                  lastCell.current = null
                  pending.current = null
                  retainColumn?.(undefined)
                  grid.focus({ preventScroll: true })
                }
              })
            }

            nodes.current.delete(id)
            return
          }

          nodes.current.set(id, node)
          if (pending.current === id) {
            pending.current = null
            focusCell(node, column)
          }
        },
        onFocus(event: FocusEvent<HTMLDivElement>) {
          if (event.currentTarget.contains(event.target)) {
            retainColumn?.(typeof column === 'string' ? column : undefined)
            pending.current = null
            lastCell.current = { row, column }
            focusedCell.current = id
          }
        },
        onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
          if (
            event.defaultPrevented ||
            event.altKey ||
            event.metaKey ||
            (event.shiftKey && event.key !== ' ' && event.key !== 'Tab')
          ) {
            return
          }

          if (event.key === 'Tab' && !event.ctrlKey) {
            tabFromCell(event)
            return
          }

          const cell = event.currentTarget

          if (event.target !== cell) {
            if (
              event.key === 'Escape' &&
              !event.ctrlKey &&
              cell.contains(cell.ownerDocument.activeElement)
            ) {
              event.preventDefault()
              focusCell(cell, column)
            }

            return
          }

          if (event.key === 'F2' && !event.ctrlKey) {
            if (focusCellControl(cell)) {
              event.preventDefault()
            }

            return
          }

          if (!event.ctrlKey && event.key === ' ' && select) {
            event.preventDefault()
            if (!event.repeat) {
              select(event.shiftKey)
            }

            return
          }

          if (!event.ctrlKey && event.key === 'Enter' && activate) {
            event.preventDefault()
            if (!event.repeat) {
              activate()
            }

            return
          }

          const rowIndex = rows.findIndex((item) => item.id === row)
          const columnIndex = columns.indexOf(column)
          let nextRow = rowIndex
          let nextColumn = columnIndex

          switch (event.key) {
            case 'ArrowUp':
              nextRow--
              break
            case 'ArrowDown':
              nextRow++
              break
            case 'ArrowLeft':
              nextColumn += direction === 'rtl' ? 1 : -1
              break
            case 'ArrowRight':
              nextColumn += direction === 'rtl' ? -1 : 1
              break
            case 'PageUp':
              nextRow = Math.max(0, rowIndex - rowsPerPage.current)
              break
            case 'PageDown':
              nextRow = Math.min(
                rows.length - 1,
                rowIndex + rowsPerPage.current,
              )

              break
            case 'Home':
              nextColumn = 0
              if (event.ctrlKey) {
                nextRow = 0
              }

              break
            case 'End':
              nextColumn = columns.length - 1
              if (event.ctrlKey) {
                nextRow = rows.length - 1
              }

              break
            default:
              return
          }

          event.preventDefault()
          focusAt(nextRow, nextColumn)
        },
      }
    },
  }
}
