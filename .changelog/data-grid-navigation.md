### Jump to a data grid row by ID

Pass `gridRef` and call `gridRef.current?.scrollToRow(id)` to reveal a row in the current virtualized body. Use `onEndReached` to request another batch of rows for an incrementally loaded grid.

Call `gridRef.current?.scrollToColumn(id)` to reveal an offscreen column without changing selection, focus, or row scroll position.
