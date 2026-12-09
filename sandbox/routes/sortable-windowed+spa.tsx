import { SortableList } from "onyxia/sortable-list";
import { useState } from "react";

const count = 1000;
const rowHeight = 48;
const viewportHeight = 320;
const initial = Array.from({ length: count }, (_, index) => index + 1);
const itemLayouts = initial.map((_, index) => ({
  top: index * rowHeight,
  height: rowHeight,
}));

export default function SortableWindowedExample() {
  const [items, setItems] = useState(initial);
  const [scrollTop, setScrollTop] = useState(0);
  const [announcement, setAnnouncement] = useState("");

  return (
    <main style={{ padding: 16, maxWidth: 520 }}>
      <h1>Windowed sortable list</h1>
      <SortableList
        items={items}
        itemLayouts={itemLayouts}
        getId={String}
        onReorder={setItems}
        onSortEvent={({ phase, item, to }) => {
          if (phase === "drop")
            setAnnouncement(`Dropped item ${item} at position ${to + 1}.`);
        }}
        renderViewport={(ref, rows, { preview }) => {
          const first = Math.max(0, Math.floor(scrollTop / rowHeight) - 2);
          const last = Math.min(
            count,
            Math.ceil((scrollTop + viewportHeight) / rowHeight) + 2,
          );
          return (
            <div
              ref={ref}
              data-testid="windowed-viewport"
              onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
              style={{
                height: viewportHeight,
                overflowY: "auto",
                overflowX: "hidden",
              }}
            >
              <ul
                style={{
                  height: count * rowHeight,
                  position: "relative",
                  margin: 0,
                  padding: 0,
                  listStyle: "none",
                }}
              >
                {rows.filter(
                  (_, index) =>
                    (index >= first && index < last) || index === preview?.from,
                )}
              </ul>
            </div>
          );
        }}
        renderItem={(
          item,
          index,
          { rowRef, handleProps, motion, isDragging, dropPosition },
        ) => (
          <li
            ref={rowRef}
            aria-setsize={count}
            aria-posinset={index + 1}
            style={{
              position: "absolute",
              top: index * rowHeight,
              height: rowHeight,
              left: 0,
              right: 0,
              zIndex: isDragging ? 1 : 0,
            }}
          >
            <div
              motion={motion}
              style={{
                display: "flex",
                height: rowHeight,
                alignItems: "center",
                gap: 8,
                boxShadow:
                  dropPosition === "before"
                    ? "inset 0 2px currentColor"
                    : dropPosition === "after"
                      ? "inset 0 -2px currentColor"
                      : undefined,
              }}
            >
              <button
                {...handleProps}
                type="button"
                aria-label={`Drag item ${item}`}
                style={{ ...handleProps.style, minHeight: 44, cursor: "grab" }}
              >
                Drag
              </button>
              <span data-testid={`windowed-position-${index}`}>
                Item {item}
              </span>
            </div>
          </li>
        )}
      />
      <p role="status" data-testid="windowed-announcement">
        {announcement}
      </p>
    </main>
  );
}
