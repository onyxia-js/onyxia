import type { RowData } from '@tanstack/table-core'
import type { GridTable } from './index.tsx'

type ExportColumn<T extends RowData> = ReturnType<
  GridTable<T>['getVisibleLeafColumns']
>[number]

type ExportRow<T extends RowData> = ReturnType<
  GridTable<T>['getRowModel']
>['rows'][number]

/** Options for exporting loaded grid data to CSV. */
export interface GridCsvOptions<T extends RowData> {
  /** Rows to export. Defaults to the model page. Use displayed to include pinned rows in their rendered order. */
  rows?: 'page' | 'displayed' | 'filtered' | 'selected'
  /** Limits the export to these visible accessor columns, retaining their grid order. */
  columnIds?: readonly string[]
  /** Provides text for a column header. Defaults to the string header or column ID. */
  formatHeader?: (column: ExportColumn<T>) => string
  /** Formats a data value. Return a number to preserve a numeric field or null for a blank field. */
  formatValue?: (
    value: unknown,
    row: ExportRow<T>,
    column: ExportColumn<T>,
  ) => string | number | boolean | null | undefined
}

/** Produces CSV from loaded data using visible accessor columns in their displayed order. */
export function exportGridCsv<T extends RowData>(
  table: GridTable<T>,
  options: GridCsvOptions<T> = {},
): string {
  const allowed = options.columnIds && new Set(options.columnIds)
  const columns = [
    ...table.getStartVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getEndVisibleLeafColumns(),
  ].filter(
    (column) => column.accessorFn && (!allowed || allowed.has(column.id)),
  )

  if (!columns.length) {
    return ''
  }

  const rows = getExportRows(table, options.rows)

  const header = columns.map((column) => {
    const name = column.columnDef.header

    return csvField(
      options.formatHeader
        ? options.formatHeader(column)
        : typeof name === 'string'
          ? name
          : column.id,
    )
  })

  const records = [header.join(',')]

  for (const row of rows) {
    records.push(
      columns
        .map((column) => {
          const value: unknown = row.getValue(column.id)

          return csvField(
            options.formatValue
              ? options.formatValue(value, row, column)
              : value,
          )
        })
        .join(','),
    )
  }

  return `${records.join('\r\n')}\r\n`
}

function getExportRows<T extends RowData>(
  table: GridTable<T>,
  scope: GridCsvOptions<T>['rows'],
): ExportRow<T>[] {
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
    default:
      return table.getRowModel().rows
  }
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
