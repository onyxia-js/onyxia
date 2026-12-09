import type { VirtualListHandle } from 'one'
import {
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  useRef,
} from 'react'

import type { DataGridHandle } from './index.tsx'

export function useGridKeyboard(
  enabled: boolean,
  direction: 'ltr' | 'rtl',
  top: readonly { id: string }[],
  center: readonly { id: string }[],
  bottom: readonly { id: string }[],
  columns: readonly { id: string }[],
  list: RefObject<VirtualListHandle | null>,
  scrollToColumn: DataGridHandle['scrollToColumn'],
  retainColumn?: (column: string | undefined) => void,
) {
  const nodes = useRef(new Map<string, HTMLDivElement>())
  const pending = useRef<string | null>(null)
  const lastCell = useRef<{ row: string; column: string } | null>(null)
  const rowsPerPage = useRef(1)
  const rows = enabled ? [...top, ...center, ...bottom] : []
  const keyFor = (row: string, column: string) => JSON.stringify([row, column])

  function focusCell(node: HTMLDivElement, columnId: string) {
    node.focus()
    scrollToColumn(columnId, { animated: false })
  }

  function focusAt(rowIndex: number, columnIndex: number) {
    const row = rows[rowIndex]
    const column = columns[columnIndex]

    if (!row || !column) {
      return
    }

    const id = keyFor(row.id, column.id)
    const node = nodes.current.get(id)

    pending.current = null
    if (node) {
      focusCell(node, column.id)
    } else {
      retainColumn?.(column.id)
      pending.current = id
      if (retainColumn) {
        scrollToColumn(column.id, { animated: false })
      }

      if (
        rowIndex >= top.length &&
        rowIndex < top.length + center.length &&
        row.id !== lastCell.current?.row
      ) {
        list.current?.scrollToIndex({
          index: rowIndex - top.length,
          animated: false,
        })
      }
    }
  }

  return {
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

      const columnIndex = previous
        ? columns.findIndex((item) => item.id === previous.column)
        : -1

      if (rowIndex >= 0 && columnIndex >= 0) {
        focusAt(rowIndex, columnIndex)
      } else {
        focusAt(0, 0)
      }
    },
    leave(event: FocusEvent<HTMLDivElement>) {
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
      column: string,
      select?: () => void,
      activate?: () => void,
    ) {
      if (!enabled) {
        return retainColumn ? { onFocus: () => retainColumn(column) } : {}
      }

      const id = keyFor(row, column)

      return {
        tabIndex: -1,
        'aria-keyshortcuts':
          [select && 'Space', activate && 'Enter'].filter(Boolean).join(' ') ||
          undefined,
        ref(node: HTMLDivElement | null) {
          if (!node) {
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
          retainColumn?.(column)
          if (event.target !== event.currentTarget) {
            return
          }

          pending.current = null
          lastCell.current = { row, column }
        },
        onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
          if (
            event.target !== event.currentTarget ||
            event.altKey ||
            event.metaKey ||
            event.shiftKey
          ) {
            return
          }

          const action =
            event.key === ' '
              ? select
              : event.key === 'Enter'
                ? activate
                : undefined

          if (action && !event.ctrlKey) {
            event.preventDefault()
            if (!event.repeat) {
              action()
            }

            return
          }

          const rowIndex = rows.findIndex((item) => item.id === row)
          const columnIndex = columns.findIndex((item) => item.id === column)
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
