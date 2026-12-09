import type {
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  ColumnVisibilityState,
  RowData,
} from '@tanstack/table-core'

import type { GridTable } from './index.tsx'

/** TanStack state slices that define the column layout. */
export interface GridColumnLayout {
  /** Order of leaf column IDs. */
  columnOrder: ColumnOrderState
  /** Visibility overrides by column ID. */
  columnVisibility: ColumnVisibilityState
  /** Pixel width overrides by column ID. */
  columnSizing: ColumnSizingState
  /** Pinned leaf IDs in logical start and end regions. */
  columnPinning: ColumnPinningState
}

/** JSON-serializable column preferences owned by the app. */
export interface SavedGridColumnLayout {
  /** Storage format version. */
  version: 1
  /** Layout values captured from the table. */
  layout: GridColumnLayout
}

/** Captures column preferences without retaining mutable table state references. */
export function captureGridColumnLayout<T extends RowData>(
  table: GridTable<T>,
): SavedGridColumnLayout {
  const { columnOrder, columnVisibility, columnSizing, columnPinning } =
    table.store.get()

  return {
    version: 1,
    layout: {
      columnOrder: [...columnOrder],
      columnVisibility: { ...columnVisibility },
      columnSizing: { ...columnSizing },
      columnPinning: {
        start: [...columnPinning.start],
        end: [...columnPinning.end],
      },
    },
  }
}

/** Validates a saved layout against the current columns and returns state for the app to apply. Unknown versions return undefined. */
export function resolveGridColumnLayout<T extends RowData>(
  table: GridTable<T>,
  saved: unknown,
): GridColumnLayout | undefined {
  const snapshot = record(saved)
  const layout = record(snapshot?.layout)

  if (snapshot?.version !== 1 || !layout) {
    return undefined
  }

  const columns = table
    .getAllFlatColumns()
    .filter((column) => column.columns.length === 0)

  const all = new Set(columns.map((column) => column.id))
  const pinnable = new Set(
    columns.filter((column) => column.getCanPin()).map((column) => column.id),
  )

  const savedVisibility = record(layout.columnVisibility)
  const savedSizing = record(layout.columnSizing)
  const columnVisibility: [string, boolean][] = []
  const columnSizing: [string, number][] = []

  for (const column of columns) {
    const visible = own(savedVisibility, column.id)

    if (typeof visible === 'boolean' && (visible || column.getCanHide())) {
      columnVisibility.push([column.id, visible])
    }

    const size = own(savedSizing, column.id)

    if (typeof size === 'number' && Number.isFinite(size) && size >= 0) {
      const min = column.columnDef.minSize ?? 20
      const max = column.columnDef.maxSize ?? Number.MAX_SAFE_INTEGER

      columnSizing.push([column.id, Math.min(max, Math.max(min, size))])
    }
  }

  const pinning = record(layout.columnPinning)
  const start = ids(pinning?.start, pinnable)

  for (const id of start) {
    pinnable.delete(id)
  }

  return {
    columnOrder: ids(layout.columnOrder, all),
    columnVisibility: Object.fromEntries(columnVisibility),
    columnSizing: Object.fromEntries(columnSizing),
    columnPinning: { start, end: ids(pinning?.end, pinnable) },
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function own(source: Record<string, unknown> | undefined, id: string): unknown {
  return source && Object.hasOwn(source, id) ? source[id] : undefined
}

function ids(value: unknown, allowed: ReadonlySet<string>) {
  if (!Array.isArray(value)) {
    return []
  }

  return [
    ...new Set(
      value.filter(
        (id): id is string => typeof id === 'string' && allowed.has(id),
      ),
    ),
  ]
}
