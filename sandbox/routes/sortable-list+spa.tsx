import { SortableList } from "onyxia/sortable-list";
import { useState } from "react";

const initial = Array.from({ length: 18 }, (_, index) => `Item ${index + 1}`);

export default function SortableListExample() {
  const [items, setItems] = useState(initial);
  const [announcement, setAnnouncement] = useState("");
  const [firstLocked, setFirstLocked] = useState(false);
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
      <p>Drag a handle, or use Space to pick up, arrow keys to move, and Space to drop. Swipe the row body to scroll.</p>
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
          onReorder={setItems}
          onSortEvent={({ phase, item, to, count }) => {
            const position = `position ${to + 1} of ${count}`;
            const message = {
              start: `Picked up ${item}, ${position}.`,
              move: `${item}, ${position}.`,
              drop: `Dropped ${item}, ${position}.`,
              cancel: `Canceled moving ${item}.`,
            };
            setAnnouncement(message[phase]);
          }}
          disabled={disabled}
          isItemDisabled={(item) => firstLocked && item === "Item 1"}
          renderViewport={(ref, rows) => (
            <div
              ref={ref}
              style={{ height: 320, overflowY: "auto", overflowX: "hidden" }}
            >
              <ul
                style={{
                  display: "flex",
                  flexDirection: "column",
                  margin: 0,
                  padding: 0,
                  listStyle: "none",
                }}
              >
                {rows}
              </ul>
            </div>
          )}
          renderItem={(
            item,
            index,
            { rowRef, motion, isDragging, isOver, handleProps },
          ) => (
            <li
              ref={rowRef}
              style={{ position: "relative", zIndex: isDragging ? 1 : 0 }}
            >
              <div
                motion={motion}
                style={{
                  display: "flex",
                  alignItems: "center",
                  opacity: isDragging ? 0.85 : 1,
                  boxShadow:
                    isOver && !isDragging
                      ? "inset 0 0 0 2px currentColor"
                      : undefined,
                }}
              >
                <button
                  {...handleProps}
                  type="button"
                  aria-label={`Drag ${item}`}
                  style={{
                    ...handleProps.style,
                    cursor: "grab",
                    minHeight: 44,
                    minWidth: 48,
                  }}
                >
                  Drag
                </button>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: 8,
                    minHeight: 44,
                    flex: 1,
                    minWidth: 0,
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
                    disabled={handleProps.disabled || index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${item} down`}
                    disabled={handleProps.disabled || index === items.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    Down
                  </button>
                </div>
              </div>
            </li>
          )}
        />
      </div>
      <button type="button" onClick={() => setFirstLocked(!firstLocked)}>
        {firstLocked ? "Unlock Item 1" : "Lock Item 1"}
      </button>
      <p role="status">{announcement}</p>
    </main>
  );
}
