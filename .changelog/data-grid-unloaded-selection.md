### Identify selected rows that are not loaded

Use `getGridSelection(table).getUnloadedIds()` or `unloadedIds` in `renderSelectionActions` to find selected IDs absent from the loaded dataset. The remote grid uses them to clear unloaded selections while keeping selected rows on the current page.
