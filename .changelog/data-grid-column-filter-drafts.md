### Discard unapplied column bounds when resetting filters

Clear filters now discards drafts in the built-in numeric and date range inputs. Set `columnFilterResetKey={queryRevision}` when restoring a saved view to discard drafts even when the applied bounds do not change.

Clear filters is available for unapplied range drafts even when no filters are active. Apps can track those drafts through `onColumnFilterPendingChange`.
