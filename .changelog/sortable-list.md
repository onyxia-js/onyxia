---
hype: 80
---

### Vertical sortable list preview

Reorder lists by dragging, using the keyboard, or pressing move buttons. Customize rows and drag handles, constrain allowed moves, and integrate with One VirtualList to render rows on demand.

```tsx
import { useState } from "react";
import { SortableList } from "onyxia/sortable-list";

export function TaskList() {
  const [tasks, setTasks] = useState([
    { id: "draft", name: "Draft" },
    { id: "review", name: "Review" },
  ]);

  return (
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
    />
  );
}
```

See the [sortable-list usage guide](https://github.com/onyxia-js/onyxia/blob/main/src/sortable-list/README.md).
