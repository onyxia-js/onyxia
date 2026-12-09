---
hype: 80
---

### Vertical sortable list preview

Use `SortableList` to reorder a controlled list with your own scroll viewport, rows, and drag handles. Drag near the viewport edge to auto-scroll, or press Escape on the focused handle to cancel. A successful drop calls `onReorder` with the new order.

```tsx
import { SortableList } from "onyxia/sortable-list";

<SortableList
  items={tasks}
  getId={(task) => task.id}
  onReorder={setTasks}
  renderViewport={(ref, rows) => (
    <div ref={ref} style={{ height: 240, overflowY: "auto" }}>
      {rows}
    </div>
  )}
  renderItem={(task, _index, { rowRef, motion, handleProps }) => (
    <div ref={rowRef}>
      <div motion={motion}>
        <button {...handleProps} type="button" aria-label={`Drag ${task.name}`}>
          Drag
        </button>
        {task.name}
      </div>
    </div>
  )}
/>;
```

The handle supports Space, Enter, and arrow keys. Use `onSortEvent` for announcements and `moveUpProps` or `getMoveProps(id, "down")` for separate move buttons.

```tsx
<button type="button" aria-label="Move task up" {...moveUpProps}>
  Move up
</button>;
```

Use stable IDs to persist a move, and `canReorder` to reserve positions across pointer, keyboard, and move-button inputs.

```tsx
canReorder={({ from, to }) => from > 0 && to > 0}
onReorder={(next, { id, previousId, nextId }) => saveMove(id, previousId, nextId)}
```

For large lists, pass measured or known row bounds and the visible range.

```tsx
itemLayouts={tasks.map((_, index) => ({ top: index * 48, height: 48 }))}
renderRange={{ start, end }}
```

The [usage guide](../src/sortable-list/README.md) covers live row displacement, edge-scroll settings, focus retention, and deferred saves.
