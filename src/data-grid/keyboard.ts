import type { VirtualListHandle } from 'one'
import {
  type ClipboardEvent,
  type ComponentPropsWithRef,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'

import type { GridCellAddress } from 'onyxia/data-grid/cell-editor.js'

/** Keyboard column ID for a row selection cell. */
export const selectionKeyboardColumn = -1
/** Keyboard column ID for a row actions cell. */
export const actionsKeyboardColumn = -2
/** A data column ID or a reserved ID for row controls. */
export type GridKeyboardColumn =
  | string
  | typeof selectionKeyboardColumn
  | typeof actionsKeyboardColumn

/** Rows, columns, and viewport actions for headless grid navigation. */
export interface GridKeyboardOptions {
  /** Whether keyboard navigation is active. Defaults to true. */
  enabled?: boolean
  /** Reading direction for horizontal navigation. Defaults to ltr. */
  direction?: 'ltr' | 'rtl'
  /** Displayed rows above the virtual body. */
  topRows?: readonly { id: string }[]
  /** Displayed body rows in virtual list order. */
  rows: readonly { id: string }[]
  /** Displayed rows below the virtual body. */
  bottomRows?: readonly { id: string }[]
  /** Visible columns in logical order, including any selection and actions columns. */
  columns: readonly GridKeyboardColumn[]
  /** Optional virtual list handle for revealing an unmounted body row. */
  listRef?: RefObject<VirtualListHandle | null>
  /** Reveals a column when moving focus horizontally. */
  revealColumn?: (column: GridKeyboardColumn) => void
  /** Keeps a data column mounted while it holds or awaits focus. */
  retainColumn?: (column: string | undefined) => void
  /** Finds a displayed replacement for a removed focused row, such as a visible ancestor. */
  recoverRow?: (rowId: string) => string | undefined
  /** Falls back to the nearest displayed position when a focused row disappears. Defaults to false. */
  focusNearestRow?: boolean
  /** Focuses search from the grid. The supplied callback returns to the origin or the grid entry. Return true when focus moved. */
  focusSearch?: (returnToGrid: () => boolean) => boolean
  /** Selects the current page when Control+A or Meta+A is pressed on the grid or a cell. */
  selectPage?: () => void
  /** Handles F2 on a focused data cell. Return true to consume the shortcut. */
  editCell?: (rowId: string, columnId: string) => boolean
  /** Handles Control+C or Meta+C on a focused data cell. Return true to consume the shortcut. */
  copyCell?: (rowId: string, columnId: string) => boolean
  /** Receives plain text from a paste event on a focused data cell. Return true to consume it. */
  pasteText?: (rowId: string, columnId: string, text: string) => boolean
  /** Handles Control+V or Meta+V on a focused data cell. Return true to consume the shortcut. */
  pasteCell?: (
    rowId: string,
    columnId: string,
    source: HTMLDivElement,
  ) => boolean
}

type GridEntryProps = Pick<
  ComponentPropsWithRef<'div'>,
  'ref' | 'tabIndex' | 'onKeyDown' | 'onBlur' | 'aria-keyshortcuts'
>

type FocusBoundaryProps = Pick<
  ComponentPropsWithRef<'span'>,
  'ref' | 'tabIndex'
>

type GridCellProps = Pick<
  ComponentPropsWithRef<'div'>,
  'ref' | 'tabIndex' | 'aria-keyshortcuts' | 'onFocus' | 'onKeyDown' | 'onPaste'
>

/** DOM bindings for composing grid keyboard navigation with app-owned presentation. */
export interface GridKeyboardBindings {
  /** Spread onto the grid container, with the caller's role and accessible name. */
  grid: GridEntryProps
  /** Spread onto each body row wrapper. */
  row: Readonly<Record<'data-grid-body-row', ''>>
  /** Spread onto a visually hidden span immediately before the grid container for reverse Tab exit. */
  beforeGrid: FocusBoundaryProps
  /** Spread onto a visually hidden span immediately after the grid container for forward Tab exit. */
  afterGrid: FocusBoundaryProps
  /** Focuses a cell by its stable row and column IDs. Returns false for an unavailable address. */
  focus: (rowId: string, columnId: GridKeyboardColumn) => boolean
  /** Returns the last focused data cell if its row and column are still displayed. */
  getLastFocusedCell: () => GridCellAddress | undefined
  /** Accepts the virtual list range to configure Page Up and Page Down distance. */
  rangeChanged: (range: { first: number; end: number }) => void
  /** Binds a cell with optional selection, activation, and logical arrow handling. Return true from navigate to consume the arrow. */
  cell: (
    rowId: string,
    columnId: GridKeyboardColumn,
    select?: (range: boolean) => void,
    activate?: () => void,
    navigate?: (edge: 'start' | 'end') => boolean,
  ) => GridCellProps
}

const noRows: readonly { id: string }[] = []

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

/** Binds keyboard focus and navigation to an app-owned or default grid. */
export function useGridKeyboard({
  enabled = true,
  direction = 'ltr',
  topRows: top = noRows,
  rows: center,
  bottomRows: bottom = noRows,
  columns,
  listRef,
  revealColumn,
  retainColumn,
  recoverRow,
  focusNearestRow,
  selectPage,
  focusSearch,
  copyCell,
  editCell,
  pasteCell,
  pasteText,
}: GridKeyboardOptions): GridKeyboardBindings {
  const gridRef = useRef<HTMLDivElement | null>(null)
  const beforeGrid = useRef<HTMLSpanElement | null>(null)
  const afterGrid = useRef<HTMLSpanElement | null>(null)
  const focusedCell = useRef<string | null>(null)
  const restoreFocus = useRef<
    (grid: HTMLDivElement, row: string, column: GridKeyboardColumn) => void
  >(() => undefined)

  const nodes = useRef(new Map<string, HTMLDivElement>())
  const pending = useRef<{ id: string; requestedFrom?: Element | null } | null>(
    null,
  )

  const lastCell = useRef<{
    row: string
    column: GridKeyboardColumn
    columnIndex: number
    rowIndex: number
    pinned: boolean
  } | null>(null)

  const rowsPerPage = useRef(1)
  const { rows, rowIndices } = useMemo(() => {
    const rows = !enabled
      ? noRows
      : top.length || bottom.length
        ? [...top, ...center, ...bottom]
        : center

    const rowIndices = new Map<string, number>()

    rows.forEach(({ id }, index) => {
      if (!rowIndices.has(id)) {
        rowIndices.set(id, index)
      }
    })

    return { rows, rowIndices }
  }, [enabled, top, center, bottom])

  const keyFor = (row: string, column: GridKeyboardColumn) =>
    JSON.stringify([row, column])

  function focusCell(node: HTMLDivElement, columnId: GridKeyboardColumn) {
    node.focus()
    revealColumn?.(columnId)
  }

  function focusAt(rowIndex: number, columnIndex: number, recover = false) {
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
      pending.current = {
        id,
        requestedFrom: recover
          ? undefined
          : gridRef.current?.ownerDocument.activeElement,
      }

      retainColumn?.(typeof column === 'string' ? column : undefined)
      if (retainColumn) {
        revealColumn?.(column)
      }

      if (
        rowIndex >= top.length &&
        rowIndex < top.length + center.length &&
        (row.id !== lastCell.current?.row ||
          !nodes.current.has(keyFor(row.id, lastCell.current.column)))
      ) {
        listRef?.current?.scrollToIndex({
          index: rowIndex - top.length,
          animated: false,
        })
      }
    }

    return true
  }

  function focusAddress(row: string, column: GridKeyboardColumn) {
    return focusAt(rowIndices.get(row) ?? -1, columns.indexOf(column))
  }

  const latestFocus = useRef(focusAddress)

  useLayoutEffect(() => {
    latestFocus.current = focusAddress

    const previous = lastCell.current

    if (previous) {
      const rowIndex = rowIndices.get(previous.row)
      const columnIndex = columns.indexOf(previous.column)

      if (rowIndex !== undefined) {
        previous.rowIndex = rowIndex
      }

      if (columnIndex >= 0) {
        previous.columnIndex = columnIndex
      }
    }

    restoreFocus.current = (grid, row, column) => {
      const columnIndex = columns.indexOf(column)
      const rowIndex = rowIndices.get(row) ?? -1
      const rowIsDisplayed = rowIndex >= 0

      if (!enabled) {
        return
      }

      if (rowIsDisplayed && columnIndex >= 0) {
        const replacement = nodes.current.get(keyFor(row, column))

        if (replacement && grid.contains(replacement)) {
          focusCell(replacement, column)
        } else if (
          lastCell.current?.pinned &&
          rowIndex >= top.length &&
          rowIndex < top.length + center.length
        ) {
          focusAt(rowIndex, columnIndex, true)
        }

        return
      }

      const previous = lastCell.current
      const nextColumn =
        columnIndex >= 0
          ? columnIndex
          : Math.min(previous?.columnIndex ?? 0, columns.length - 1)

      focusedCell.current = null
      lastCell.current = null
      pending.current = null

      const replacement = rowIsDisplayed ? undefined : recoverRow?.(row)
      const nearest =
        focusNearestRow && previous?.row === row
          ? Math.min(previous.rowIndex, rows.length - 1)
          : -1

      const nextRow = rowIsDisplayed
        ? rowIndex
        : ((replacement === undefined
            ? undefined
            : rowIndices.get(replacement)) ?? nearest)

      if (!focusAt(nextRow, nextColumn, true)) {
        retainColumn?.(undefined)
        grid.focus({ preventScroll: true })
      }
    }
  })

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

  function selectPageFromKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (
      !selectPage ||
      event.defaultPrevented ||
      event.target !== event.currentTarget ||
      !(event.ctrlKey || event.metaKey) ||
      event.altKey ||
      event.shiftKey ||
      event.key.toLowerCase() !== 'a'
    ) {
      return false
    }

    event.preventDefault()
    if (!event.repeat) {
      selectPage()
    }

    return true
  }

  function focusSearchFromKeyboard(
    event: KeyboardEvent<HTMLDivElement>,
    origin?: { row: string; column: GridKeyboardColumn },
  ) {
    const grid = gridRef.current

    if (
      !focusSearch ||
      !grid ||
      event.defaultPrevented ||
      event.repeat ||
      event.nativeEvent.isComposing ||
      event.target !== event.currentTarget ||
      event.key !== '/' ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return false
    }

    if (
      !focusSearch(() => {
        if (gridRef.current !== grid) {
          return false
        }

        if (origin && latestFocus.current(origin.row, origin.column)) {
          return true
        }

        grid.focus({ preventScroll: true })
        return grid.ownerDocument.activeElement === grid
      })
    ) {
      return false
    }

    event.preventDefault()
    return true
  }

  function enter(event: KeyboardEvent<HTMLDivElement>) {
    if (selectPageFromKeyboard(event) || focusSearchFromKeyboard(event)) {
      return
    }

    if (
      event.target !== event.currentTarget ||
      (event.key !== 'Enter' && event.key !== 'ArrowDown')
    ) {
      return
    }

    event.preventDefault()

    const previous = lastCell.current
    const rowIndex = previous ? (rowIndices.get(previous.row) ?? -1) : -1

    const columnIndex = previous ? columns.indexOf(previous.column) : -1

    if (rowIndex >= 0 && columnIndex >= 0) {
      focusAt(rowIndex, columnIndex)
    } else {
      focusAt(0, 0)
    }
  }

  function leave(event: FocusEvent<HTMLDivElement>) {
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
  }

  return {
    grid: {
      ref: enabled ? gridRef : undefined,
      tabIndex: enabled ? 0 : undefined,
      'aria-keyshortcuts': enabled
        ? [selectPage && 'Control+A Meta+A', focusSearch && '/']
            .filter(Boolean)
            .join(' ') || undefined
        : undefined,
      onKeyDown: enabled ? enter : undefined,
      onBlur: enabled || retainColumn ? leave : undefined,
    },
    row: { 'data-grid-body-row': '' },
    beforeGrid: { ref: beforeGrid, tabIndex: -1 },
    afterGrid: { ref: afterGrid, tabIndex: -1 },
    focus: focusAddress,
    getLastFocusedCell() {
      const last = lastCell.current

      if (
        last &&
        typeof last.column === 'string' &&
        rowIndices.has(last.row) &&
        columns.includes(last.column)
      ) {
        return { rowId: last.row, columnId: last.column }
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
      navigate?: (edge: 'start' | 'end') => boolean,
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
          focusSearch && '/',
          select && 'Space Shift+Space',
          selectPage && 'Control+A Meta+A',
          copyCell && typeof column === 'string' && 'Control+C Meta+C',
          (pasteCell || pasteText) &&
            typeof column === 'string' &&
            'Control+V Meta+V',
          activate && 'Enter',
          navigate && 'ArrowLeft ArrowRight',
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
                  grid.ownerDocument.activeElement === grid.ownerDocument.body
                ) {
                  restoreFocus.current(grid, row, column)
                }
              })
            }

            nodes.current.delete(id)
            return
          }

          nodes.current.set(id, node)
          if (pending.current?.id === id) {
            const { requestedFrom } = pending.current
            const { activeElement, body } = node.ownerDocument

            pending.current = null

            if (activeElement === requestedFrom || activeElement === body) {
              focusCell(node, column)
            } else {
              retainColumn?.(undefined)
            }
          }
        },
        onFocus(event: FocusEvent<HTMLDivElement>) {
          if (event.currentTarget.contains(event.target)) {
            retainColumn?.(typeof column === 'string' ? column : undefined)
            pending.current = null

            const index = rowIndices.get(row)

            lastCell.current = {
              row,
              column,
              columnIndex: columns.indexOf(column),
              rowIndex: index ?? -1,
              pinned:
                index !== undefined &&
                (index < top.length || index >= top.length + center.length),
            }

            focusedCell.current = id
          }
        },
        onPaste:
          pasteText && typeof column === 'string'
            ? (event: ClipboardEvent<HTMLDivElement>) => {
                if (
                  event.defaultPrevented ||
                  event.target !== event.currentTarget ||
                  event.currentTarget.ownerDocument.activeElement !==
                    event.currentTarget
                ) {
                  return
                }

                const clipboard =
                  event.clipboardData as ClipboardEvent['clipboardData'] & {
                    getData?: (type: string) => string
                  }

                const text = clipboard?.getData?.('text/plain')

                if (text && pasteText(row, column, text)) {
                  event.preventDefault()
                }
              }
            : undefined,
        onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
          if (
            selectPageFromKeyboard(event) ||
            focusSearchFromKeyboard(event, { row, column })
          ) {
            return
          }

          const key = event.key.toLowerCase()
          const clipboardAction =
            key === 'c' ? copyCell : key === 'v' ? pasteCell : undefined

          if (
            clipboardAction &&
            typeof column === 'string' &&
            !event.defaultPrevented &&
            !event.repeat &&
            event.target === event.currentTarget &&
            (event.ctrlKey || event.metaKey) &&
            !event.altKey &&
            !event.shiftKey &&
            clipboardAction(row, column, event.currentTarget)
          ) {
            event.preventDefault()
            return
          }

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
            const editing =
              !event.repeat &&
              !event.nativeEvent.isComposing &&
              typeof column === 'string' &&
              editCell?.(row, column)

            if (editing || focusCellControl(cell)) {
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

          if (
            navigate &&
            !event.ctrlKey &&
            (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
          ) {
            const towardEnd =
              (event.key === 'ArrowRight') === (direction === 'ltr')

            if (navigate(towardEnd ? 'end' : 'start')) {
              event.preventDefault()
              return
            }
          }

          const rowIndex = rowIndices.get(row) ?? -1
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
