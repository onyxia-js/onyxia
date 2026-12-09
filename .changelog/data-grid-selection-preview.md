### Keep matching selection previews current

`getGridMatchingSelection(loadedIds, excludedIds).updateExclusions(update)` now keeps the original exclusions set when selection is unchanged. The server sandbox cancels an in-flight count preview when the selection changes.
