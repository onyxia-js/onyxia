---
hype: 52
---

### Use vanilla stores with Valtio projections

Use `createProjection()` to read an existing vanilla store through Valtio snapshots and subscriptions. The source owns writes and publishes changes, and the projection updates nested proxies in place. Provide item keys to keep subscriptions attached to the same rows across reorders.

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

[Valtio projection usage guide](../src/valtio/README.md#project-vanilla-state)

#### Limitations

The source must expose an acyclic state tree of plain objects, arrays, and primitives. Writes use the source’s explicit write interface. Synchronous Valtio subscribers can observe intermediate property changes.
