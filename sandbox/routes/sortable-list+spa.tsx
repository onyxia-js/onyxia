import { SortableList } from "onyxia/sortable-list";
import { useState } from "react";

const initial = Array.from({ length: 18 }, (_, index) => `Item ${index + 1}`);

export default function SortableListExample() {
  const [items, setItems] = useState(initial);
  const [disabled, setDisabled] = useState(false);

  function move(from: number, to: number) {
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    setItems(next);
  }

  return (
    <main style={{ padding: 16, maxWidth: 520 }}>
      <h1>Sortable list</h1>
      <p>Drag a handle to reorder. Swipe the row body to scroll.</p>
      <button type="button" onClick={() => setDisabled(!disabled)}>
        {disabled ? "Enable dragging" : "Disable dragging"}
      </button>
      <button type="button" onClick={() => setItems(initial)}>
        Reset order
      </button>
      <div data-testid="sortable-region">
        <SortableList
          items={items}
          getId={(item) => item}
          getHandleLabel={(item) => `Drag ${item}`}
          onReorder={setItems}
          height={320}
          disabled={disabled}
          renderItem={(item, index) => (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: 8,
                minHeight: 44,
              }}
            >
              <span
                data-testid={`sortable-position-${index}`}
                style={{ flex: 1 }}
              >
                {item}
              </span>
              <button
                type="button"
                aria-label={`Move ${item} up`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                Up
              </button>
              <button
                type="button"
                aria-label={`Move ${item} down`}
                disabled={index === items.length - 1}
                onClick={() => move(index, index + 1)}
              >
                Down
              </button>
            </div>
          )}
        />
      </div>
    </main>
  );
}
