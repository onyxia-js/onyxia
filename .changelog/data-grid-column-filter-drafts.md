### Discard unapplied column bounds when resetting filters

Clear filters now discards drafts in the built-in numeric and date range inputs. Set `columnFilterResetKey={queryRevision}` when restoring a saved view to discard drafts even when the applied bounds do not change.
