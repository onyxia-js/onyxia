### Stream grid rows to a CSV file

Use `streamGridCsv(table, options)` with `saveStreamAs` to save loaded grid rows as CSV one record at a time.

The remote grid example shows how to cancel a server CSV export and discard an incomplete file. Pass the same abort signal to the fetch and to `saveStreamAs`.
