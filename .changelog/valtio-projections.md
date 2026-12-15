---
hype: 52
---

### Use vanilla stores with Valtio projections

Use `createProjection()` to read an existing vanilla store through Valtio snapshots and subscriptions. The source owns writes and publishes changes, and the projection updates nested proxies in place.

```ts
import {
  type ProjectionSource,
  createProjection,
  snapshot,
} from 'onyxia/valtio'

function readUpdatedCount(source: ProjectionSource<{ count: number }, number>) {
  const projection = createProjection(source)
  try {
    projection.write(1)
    return snapshot(projection.state$).count
  } finally {
    projection.dispose()
  }
}
```

Use stable IDs to keep watching the original first row when the source reorders the list. Call the returned function to stop watching.

```ts
import {
  type ProjectionSource,
  createProjection,
  subscribe,
} from 'onyxia/valtio'

type Row = { id: string; label: string }

function watchFirstRow(source: ProjectionSource<{ rows: Row[] }, Row[]>) {
  const projection = createProjection(source, {
    getArrayItemKey: (item) =>
      'id' in item && typeof item.id === 'string' ? item.id : undefined,
  })
  const firstRow$ = projection.state$.rows[0]
  const unsubscribe = firstRow$
    ? subscribe(firstRow$, () => console.log(firstRow$.label))
    : () => {}

  // The subscription follows the row's ID if the source moves it.
  return () => {
    unsubscribe()
    projection.dispose()
  }
}
```

[Valtio projection usage guide](../src/valtio/README.md#project-vanilla-state)

#### Limitations

The source must expose an acyclic state tree of plain objects, arrays, and primitives. Writes use the source’s explicit write interface. Synchronous Valtio subscribers can observe intermediate property changes.
