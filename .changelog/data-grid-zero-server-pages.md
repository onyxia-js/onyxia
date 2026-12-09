### Show the correct empty state when a server reports zero pages

A grid with `manualPagination: true` and `pageCount: 0` shows the empty or no-matches state even if its last requested page is past page one.
