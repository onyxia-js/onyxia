---
hype: 45
---

### Load remote grid results with cancellation and retry

Call `useGridRequest(query, loadPeople, 'Could not load people')` to retain the last successful data and pass the current request state to the grid. The loader receives an abort signal.

Pass `{ enabled: false }` as the fourth argument to wait for a required input or pause loading. The hook reports idle and keeps the last successful rows.

Pass `{ initialData: prefetchedPeople }` to start with existing results. Add `revalidateOnMount: true` to fetch right away while keeping those results visible.

Pass `{ dataScope: accountId }` to clear retained rows immediately when the application switches datasets.
