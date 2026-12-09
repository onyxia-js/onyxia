### Load remote grid results with cancellation and retry

Call `useGridRequest(query, loadPeople, 'Could not load people')` to retain the last successful data and pass the current request state to the grid. The loader receives an abort signal.
