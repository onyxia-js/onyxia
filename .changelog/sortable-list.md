---
hype: 80
---

### Experimental vertical sortable list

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

Keyboard users can pick up and drop rows with Space or Enter, move with the arrow keys, and cancel with Escape. Use `onSortEvent` to announce the current position in a live region.

Use `isItemDisabled` to prevent individual rows from being picked up. Disabling the active row cancels its sort.

Bind `moveUpProps` and `moveDownProps` to your own buttons to provide accessible reordering without a drag.

Rows can resize while a pointer drag is active. Collision detection and the auto-scroll limit update to match the new layout.

Use `canReorder` to reserve positions and apply the same destination rule to drags, keyboard sorting, and move buttons.

Use `autoScroll={{ edgeSize: 32, maxSpeed: 480 }}` to tune pointer auto-scroll. The maximum speed is measured in CSS pixels per second.

Pointer sorting starts after vertical movement. Replacing the active viewport or dragged row cancels the pointer sort.

Use `dropPosition` and `projectedIndex` for custom insertion feedback. The viewport renderer receives `preview` and `cancel` for caller-owned sort controls.

Use `onReorder={(items, { id, previousId, nextId }) => saveMove(id, previousId, nextId)}` to persist a move using stable IDs.

Pass `itemLayouts={items.map((_, index) => ({ top: index * 48, height: 48 }))}` so a windowed renderer can sort across unmounted rows. Use `renderRange={{ start, end }}` to create only the visible row elements and retain the active row automatically.

Escape brings the original handle back into view after a keyboard preview. Lists using `renderRange` keep a focused handle mounted after it scrolls out of the window.

Use `getMoveProps(selectedId, "up")` in the viewport renderer to put an accessible move control outside the scroll area.

Replacing a handle during a pointer sort cancels that gesture. Its release cannot commit a reorder on the replacement.

Keyboard focus recovers when a controlled reorder is applied or discarded after a save with `disabled={saving}`.

Use `layoutOffset` on inner row content to preview the next layout while a sort is active, including lists with unequal row heights.
