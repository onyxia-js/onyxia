import type {
  ColumnOrderState,
  ColumnPinningState,
  ColumnSizingState,
  ColumnVisibilityState,
  RowData,
} from '@tanstack/table-core'

import { getGridColumnSizeBounds } from './column-sizing.ts'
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
  /** Leaf column IDs present when this layout was saved. Older snapshots may omit them. */
  knownColumnIds?: string[]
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
    knownColumnIds: schemaColumns(table).map((column) => column.id),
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

/**
 * Validates a saved layout against the current columns and returns state for the app to apply.
 * New columns retain their default order and pin positions. Unknown versions return undefined.
 */
export function resolveGridColumnLayout<T extends RowData>(
  table: GridTable<T>,
  saved: unknown,
): GridColumnLayout | undefined {
  const snapshot = record(saved)
  const layout = record(snapshot?.layout)

  if (snapshot?.version !== 1 || !layout) {
    return undefined
  }

  const columns = schemaColumns(table)
  const all = new Set(columns.map((column) => column.id))
  const pinnable = new Set(
    columns.filter((column) => column.getCanPin()).map((column) => column.id),
  )

  const known = snapshot.knownColumnIds
  const knownIds =
    Array.isArray(known) && known.every((id) => typeof id === 'string')
      ? new Set<string>(known)
      : undefined

  const newColumns = new Set(
    knownIds ? [...all].filter((id) => !knownIds.has(id)) : [],
  )

  const defaults = table.initialState
  const savedVisibility = record(layout.columnVisibility)
  const savedSizing = record(layout.columnSizing)
  const columnVisibility: [string, boolean][] = []
  const columnSizing: [string, number][] = []

  for (const column of columns) {
    const newColumn = newColumns.has(column.id)
    const visible = own(
      newColumn ? defaults.columnVisibility : savedVisibility,
      column.id,
    )

    if (typeof visible === 'boolean' && (visible || column.getCanHide())) {
      columnVisibility.push([column.id, visible])
    }

    const sizing =
      newColumn || !column.getCanResize() ? defaults.columnSizing : savedSizing

    const size = own(sizing, column.id)

    if (typeof size === 'number' && Number.isFinite(size) && size >= 0) {
      const { min, max } = getGridColumnSizeBounds(table, column)

      columnSizing.push([column.id, Math.min(max, Math.max(min, size))])
    }
  }

  const pinning = record(layout.columnPinning)
  const savedPins = new Set([...pinnable].filter((id) => !newColumns.has(id)))
  const defaultPins = new Set([...pinnable].filter((id) => newColumns.has(id)))
  const start = restorePinOrder(
    pinning?.start,
    defaults.columnPinning.start,
    savedPins,
    defaultPins,
  )

  for (const id of start) {
    savedPins.delete(id)
    defaultPins.delete(id)
  }

  const end = restorePinOrder(
    pinning?.end,
    defaults.columnPinning.end,
    savedPins,
    defaultPins,
  )

  return {
    columnOrder: restoreColumnOrder(
      layout.columnOrder,
      defaults.columnOrder,
      all,
      newColumns,
    ),
    columnVisibility: Object.fromEntries(columnVisibility),
    columnSizing: Object.fromEntries(columnSizing),
    columnPinning: { start, end },
  }
}

function restoreColumnOrder(
  saved: unknown,
  defaultOrder: ColumnOrderState,
  columns: ReadonlySet<string>,
  added: ReadonlySet<string>,
): ColumnOrderState {
  const order = ids(saved, columns).filter((id) => !added.has(id))

  if (!added.size) {
    return order
  }

  const defaults = ids(defaultOrder, columns)

  if (!order.length) {
    return defaults
  }

  const slots = new Set([...defaults, ...columns])
  const existing = new Set(
    [...order, ...columns].filter((id) => !added.has(id)),
  )

  return fillOrderSlots(slots, existing, added)
}

function restorePinOrder(
  saved: unknown,
  defaults: string[],
  savedPins: ReadonlySet<string>,
  defaultPins: ReadonlySet<string>,
) {
  const existing = ids(saved, savedPins)
  const allowed = new Set([...existing, ...defaultPins])
  const slots = new Set([...ids(defaults, allowed), ...existing])

  return fillOrderSlots(slots, existing, defaultPins)
}

function fillOrderSlots(
  slots: Iterable<string>,
  existing: Iterable<string>,
  added: ReadonlySet<string>,
) {
  const ordered = existing[Symbol.iterator]()

  return Array.from(slots, (id) =>
    added.has(id) ? id : (ordered.next().value ?? id),
  )
}

function schemaColumns<T extends RowData>(table: GridTable<T>) {
  return table
    .getAllFlatColumns()
    .filter((column) => column.columns.length === 0)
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
