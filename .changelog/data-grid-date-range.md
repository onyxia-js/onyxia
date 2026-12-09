### Filter calendar dates by inclusive ranges

Use `{ accessorKey: "dueDate", filterFn: gridDateRangeFilter }` for ISO date-only columns. The default controls accept open bounds, validate real calendar dates, and preserve the applied filter while editing. Use `parseGridDateRange(start, end)` from an app-owned control.
