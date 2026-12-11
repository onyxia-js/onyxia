import type { RowData } from '@tanstack/table-core'
import type { GridTable } from 'onyxia/data-grid/index.js'

type ExportColumn<T extends RowData> = ReturnType<
  GridTable<T>['getVisibleLeafColumns']
>[number]

type ExportRow<T extends RowData> = ReturnType<
  GridTable<T>['getRowModel']
>['rows'][number]

/** Options for exporting loaded grid data to CSV. */
export interface GridCsvOptions<T extends RowData> {
  /**
   * Rows to export. Defaults to the model page.
   * Use displayed to include pinned rows, or pass loaded row IDs in the desired order.
   * Use filtered-records to include loaded records inside collapsed groups and branches.
   * Repeated IDs and IDs absent from the loaded dataset are ignored.
   */
  rows?:
    | 'page'
    | 'displayed'
    | 'filtered'
    | 'filtered-records'
    | 'selected'
    | readonly string[]
  /** Filters the export to these IDs. Without an explicit order, only visible columns are considered. */
  columnIds?: readonly string[]
  /** Exports these accessor columns in caller order, including hidden columns explicitly named here. */
  orderedColumnIds?: readonly string[]
  /** Provides text for a column header. Defaults to the string header or column ID. */
  formatHeader?: (column: ExportColumn<T>) => string
  /** Formats a data value. Return a number to preserve a numeric field or null for a blank field. */
  formatValue?: (
    value: unknown,
    row: ExportRow<T>,
    column: ExportColumn<T>,
  ) => string | number | boolean | null | undefined
}

/**
 * Produces CSV from loaded data using the requested accessor columns.
 *
 * @featured
 */
export function exportGridCsv<T extends RowData>(
  table: GridTable<T>,
  options: GridCsvOptions<T> = {},
): string {
  return Array.from(csvRecords(table, options).iterator).join('')
}

/** Generation progress for the rows captured by a CSV stream. */
export interface GridCsvProgress {
  /** Number of data rows emitted so far, excluding the header. */
  generatedRows: number
  /** Total data rows captured when the stream was created. */
  totalRows: number
}

/** Options for generating a cancellable CSV stream. */
export interface GridCsvStreamOptions<T extends RowData>
  extends GridCsvOptions<T> {
  /** Aborts the stream and rejects pending and subsequent reads. */
  signal?: AbortSignal
  /** Called after each emitted record. The header reports zero data rows. */
  onProgress?: (progress: GridCsvProgress) => void
}

/**
 * Streams UTF-8 CSV one record at a time using the rows and columns captured at creation.
 * The stream errors if the table replaces its column definitions before a read.
 *
 * @featured
 */
export function streamGridCsv<T extends RowData>(
  table: GridTable<T>,
  { signal, onProgress, ...options }: GridCsvStreamOptions<T> = {},
): ReadableStream<Uint8Array> {
  const columnDefs = table.options.columns
  let records = signal?.aborted ? undefined : csvRecords(table, options)
  const encoder = new TextEncoder()
  let generatedRows = -1
  let detachAbort: (() => void) | undefined

  function release() {
    records = undefined
    detachAbort?.()
    detachAbort = undefined
  }

  return new ReadableStream(
    {
      start(controller) {
        if (!signal) {
          return
        }

        function abort() {
          release()
          controller.error(signal?.reason)
        }

        if (signal.aborted) {
          abort()
        } else {
          signal.addEventListener('abort', abort, { once: true })
          detachAbort = () => signal.removeEventListener('abort', abort)
        }
      },
      pull(controller) {
        if (table.options.columns !== columnDefs) {
          release()
          controller.error(
            new Error('Grid column definitions changed during CSV export'),
          )

          return
        }

        try {
          const record = records?.iterator.next()

          if (!records || !record) {
            return
          }

          if (record.done) {
            release()
            controller.close()
          } else {
            controller.enqueue(encoder.encode(record.value))
            generatedRows += 1
            onProgress?.({ generatedRows, totalRows: records.totalRows })
          }
        } catch (error) {
          release()
          controller.error(error)
        }
      },
      cancel: release,
    },
    { highWaterMark: 0 },
  )
}

function csvRecords<T extends RowData>(
  table: GridTable<T>,
  options: GridCsvOptions<T>,
) {
  const { rows: scope, formatHeader, formatValue } = options
  const columns = getExportColumns(table, options)
  const rows = columns.length ? getExportRows(table, scope).slice() : []

  return { iterator: records(), totalRows: rows.length }

  function* records() {
    if (!columns.length) {
      return
    }

    const header = columns.map((column) => {
      const name = column.columnDef.header

      return csvField(
        formatHeader
          ? formatHeader(column)
          : typeof name === 'string'
            ? name
            : column.id,
      )
    })

    yield csvRecord(header)

    for (const row of rows) {
      yield csvRecord(
        columns.map((column) => {
          const value: unknown = row.getValue(column.id)

          return csvField(formatValue ? formatValue(value, row, column) : value)
        }),
      )
    }
  }
}

function getExportColumns<T extends RowData>(
  table: GridTable<T>,
  { columnIds, orderedColumnIds }: GridCsvOptions<T>,
) {
  const allowed = columnIds && new Set(columnIds)

  if (orderedColumnIds) {
    const columns = new Map(
      table.getAllLeafColumns().map((column) => [column.id, column]),
    )

    return Array.from(new Set(orderedColumnIds)).flatMap((id) => {
      const column = columns.get(id)

      return column?.accessorFn && (!allowed || allowed.has(id)) ? [column] : []
    })
  }

  return [
    ...table.getStartVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getEndVisibleLeafColumns(),
  ].filter(
    (column) => column.accessorFn && (!allowed || allowed.has(column.id)),
  )
}

function csvRecord(fields: string[]): string {
  return `${fields.join(',')}\r\n`
}

function getExportRows<T extends RowData>(
  table: GridTable<T>,
  scope: GridCsvOptions<T>['rows'],
): ExportRow<T>[] {
  if (scope !== undefined && typeof scope !== 'string') {
    const loaded = table.getCoreRowModel().rowsById

    return Array.from(new Set(scope)).flatMap((id) =>
      Object.hasOwn(loaded, id) ? [loaded[id]] : [],
    )
  }

  switch (scope) {
    case 'displayed':
      return [
        ...table.getTopRows(),
        ...table.getCenterRows(),
        ...table.getBottomRows(),
      ]
    case 'selected':
      return table.getSelectedRowModel().flatRows
    case 'filtered':
      return table.getPrePaginatedRowModel().rows
    case 'filtered-records':
      return getFilteredRecords(table)
    default:
      return table.getRowModel().rows
  }
}

function getFilteredRecords<T extends RowData>(
  table: GridTable<T>,
): ExportRow<T>[] {
  const records: ExportRow<T>[] = []

  function collect(rows: readonly ExportRow<T>[]) {
    for (const row of rows) {
      if (!row.getIsGrouped()) {
        records.push(row)
      }

      collect(row.subRows)
    }
  }

  collect(table.getPreExpandedRowModel().rows)
  return records
}

function csvField(value: unknown): string {
  if (value == null) {
    return ''
  }

  const text =
    value instanceof Date && Number.isFinite(value.getTime())
      ? value.toISOString()
      : String(value)

  // Prefix formula-like text before quoting so spreadsheet importers can read it as text.
  const escaped =
    typeof value !== 'number' && /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/u.test(text)
      ? `'${text}`
      : text

  return /[",\r\n]/u.test(escaped)
    ? `"${escaped.replaceAll('"', '""')}"`
    : escaped
}
