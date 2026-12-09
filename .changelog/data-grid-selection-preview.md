### Keep matching selection previews current

`getGridMatchingSelection(loadedIds, excludedIds).updateExclusions(update)` now keeps the original exclusions set when selection is unchanged. The server sandbox cancels an in-flight count preview when the selection changes.

The remote grid also previews explicitly selected IDs across pages and reports how many of those IDs are unavailable on the server.

Clear unavailable selection removes the IDs reported unavailable by the server while preserving valid selections on other pages.
