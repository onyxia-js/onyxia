### Debounce grid search while typing

Use `searchDebounceMs` to delay the default search input’s changes. Enter applies the draft immediately. Use `onSearchPendingChange` to track unapplied text. Custom inputs can use `useGridSearchDraft`.

Use the third argument to `renderSearch` to share the debounced search draft and Clear filters action with a custom input.

Set `searchResetKey={queryRevision}` and increment the revision on saved-view restore to discard an unapplied draft.
