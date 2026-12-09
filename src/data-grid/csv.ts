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
  /** Rows to export. Defaults to the current page. */
  rows?: 'page' | 'filtered' | 'selected'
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
  const columns = [
    ...table.getStartVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getEndVisibleLeafColumns(),
  ].filter((column) => column.accessorFn)

  if (!columns.length) {
    return ''
  }

  const rows =
    options.rows === 'selected'
      ? table.getSelectedRowModel().flatRows
      : options.rows === 'filtered'
        ? table.getPrePaginatedRowModel().rows
        : table.getRowModel().rows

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
