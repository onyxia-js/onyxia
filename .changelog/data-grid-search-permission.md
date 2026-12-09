### Honor filtering permissions in live search

The grid disables search and cancels pending drafts when filtering is turned off. Custom inputs can bind `disabled={!filters.canSearch}` using the state from `getGridFilters(table)` or `renderSearch`.
