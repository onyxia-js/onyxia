import type { RowData } from '@tanstack/table-core'
import { arrayMove } from 'onyxia/sortable-list/geometry.js'
import type { GridTable } from 'onyxia/data-grid/index.js'
import { type DataGridMessages, defaultGridMessages } from 'onyxia/data-grid/messages.js'

type SortMessages = Pick<DataGridMessages, 'sorted' | 'sortPriority'>

/** State and actions for an app-owned column sort control. */
export interface GridColumnSort {
  /** Current direction, or false when the column is unsorted. */
  direction: 'asc' | 'desc' | false
  /** One-based priority, or zero when the column is unsorted. */
  priority: number
  /** Moves this sort one place toward the primary sort, when available. */
  earlier?: () => void
  /** Moves this sort one place away from the primary sort, when available. */
  later?: () => void
  /** Whether sorting options permit explicit removal. */
  canRemove: boolean
  /** Cycles the direction using TanStack's sorting and multi-sort settings. */
  cycle: (multi?: boolean) => void
  /** Cycles the sort using the table's current multi-sort event policy. */
  toggleFromEvent: (event: unknown) => void
  /** Formats the header's direction and, when multiple sorts are active, its priority. */
  labelSuffix: (messages?: Partial<SortMessages>) => string
  /** Sets a direction, preserving other sorts when multi-sort is permitted. */
  setDirection: (direction: 'asc' | 'desc') => void
  /** Removes this column's sort when removal is permitted. */
  clear: () => void
}

/** An active sort whose column has no visible header. */
export interface GridHiddenSort {
  /** Stable column ID. */
  columnId: string
  /** String header or column ID when the app renders its own header template. */
  label: string
  /** Active sort direction. */
  direction: 'asc' | 'desc'
  /** One-based priority among all active sorts, including visible columns. */
  priority: number
}

/** Lists active sorts on hidden columns in sort priority order. */
export function getGridHiddenSorts<T extends RowData>(
  table: GridTable<T>,
): GridHiddenSort[] {
  return table.store.get().sorting.flatMap(({ id, desc }, index) => {
    const column = table.getColumn(id)

    if (!column || column.getIsVisible()) {
      return []
    }

    const header = column.columnDef.header

    return [
      {
        columnId: id,
        label: typeof header === 'string' ? header : id,
        direction: desc ? 'desc' : 'asc',
        priority: index + 1,
      },
    ]
  })
}

/** A column or group and the controls available for sorting it. */
export interface GridSortableColumn {
  /** Stable column ID. */
  columnId: string
  /** String header or column ID when the app renders its own header template. */
  label: string
  /** Direction, priority, and actions for this column. */
  sort: GridColumnSort
}

/** Sort controls for an app-owned panel. */
export interface GridSortControls {
  /** Whether more than one sort is currently active. */
  multipleSorts: boolean
  /** Sortable groups and leaf columns, including hidden columns. */
  columns: readonly GridSortableColumn[]
}

/** Lists each sortable column or group once, regardless of how its header is rendered. */
export function getGridSortControls<T extends RowData>(
  table: GridTable<T>,
): GridSortControls {
  const all = table.getAllFlatColumns()
  const groups = all.filter((column) => column.columns.length > 0)
  const ordered = new Set([...groups, ...table.getAllLeafColumns(), ...all])
  const columns = [...ordered].flatMap((column) => {
    const sort = getGridColumnSort(table, column.id)

    if (!sort) {
      return []
    }

    const header = column.columnDef.header

    return [
      {
        columnId: column.id,
        label: typeof header === 'string' ? header : column.id,
        sort,
      },
    ]
  })

  return { columns, multipleSorts: table.store.get().sorting.length > 1 }
}

/** Gets controls for a sortable column without rendering UI. */
export function getGridColumnSort<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
): GridColumnSort | undefined {
  const readSortable = () => {
    const current = table.getColumn(columnId)

    return current?.getCanSort() ? current : undefined
  }

  const column = readSortable()

  if (!column) {
    return
  }

  const canRemove = (count: number) =>
    (table.options.enableSortingRemoval ?? true) &&
    (count <= 1 || (table.options.enableMultiRemove ?? true))

  const direction = column.getIsSorted()
  const sortIndex = column.getSortIndex()
  const sortCount = table.store.get().sorting.length

  function movePriority(offset: -1 | 1) {
    if (!readSortable()) {
      return
    }

    table.setSorting((current) => {
      const from = current.findIndex(({ id }) => id === columnId)
      const to = from + offset

      return from >= 0 && to >= 0 && to < current.length
        ? arrayMove(current, from, to)
        : current
    })
  }

  return {
    direction,
    priority: sortIndex + 1,
    earlier: sortIndex > 0 ? () => movePriority(-1) : undefined,
    later:
      sortIndex >= 0 && sortIndex < sortCount - 1
        ? () => movePriority(1)
        : undefined,
    canRemove: canRemove(sortCount),
    cycle: (multi = false) => readSortable()?.toggleSorting(undefined, multi),
    toggleFromEvent: (event) =>
      readSortable()?.getToggleSortingHandler()?.(event),
    labelSuffix({
      sorted = defaultGridMessages.sorted,
      sortPriority = defaultGridMessages.sortPriority,
    } = {}) {
      if (!direction) {
        return ''
      }

      return (
        sorted(direction) + (sortCount > 1 ? sortPriority(sortIndex + 1) : '')
      )
    },
    setDirection(direction) {
      const currentColumn = readSortable()

      if (!currentColumn) {
        return
      }

      const desc = direction === 'desc'

      table.setSorting((current) => {
        const index = current.findIndex(({ id }) => id === columnId)
        const entry = { id: columnId, desc }

        if (current[index]?.desc === desc) {
          return current
        }

        if (!currentColumn.getCanMultiSort()) {
          return [entry]
        }

        if (index >= 0) {
          return current.map((sort, position) =>
            position === index ? entry : sort,
          )
        }

        const next = [...current, entry]
        const limit = table.options.maxMultiSortColCount ?? next.length

        return next.slice(Math.max(0, next.length - limit))
      })
    },
    clear() {
      if (!readSortable()) {
        return
      }

      table.setSorting((current) =>
        canRemove(current.length) && current.some(({ id }) => id === columnId)
          ? current.filter(({ id }) => id !== columnId)
          : current,
      )
    },
  }
}
