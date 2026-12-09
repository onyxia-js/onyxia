### Stream grid rows to a CSV file

Use `streamGridCsv(table, options)` with `saveStreamAs` to save loaded grid rows as CSV one record at a time.

The remote grid example shows how to cancel a server CSV export and discard an incomplete file. Pass the same abort signal to the fetch and to `saveStreamAs`.

Browsers without a streaming save picker can prepare a size-limited CSV and download it from a separate button in the remote example.

The remote grid can export individually selected rows across pages and filters using the grid's selected IDs.
