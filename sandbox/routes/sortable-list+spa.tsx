import { SortableList, type SortableReorder } from "onyxia/sortable-list";
import { useState } from "react";

const initial = Array.from({ length: 18 }, (_, index) => `Item ${index + 1}`);

export default function SortableListExample() {
  const [items, setItems] = useState(initial);
  const [selectedId, setSelectedId] = useState("Item 1");
  const [viewportVersion, setViewportVersion] = useState(0);
  const [lastMove, setLastMove] = useState<SortableReorder>();
  const [announcement, setAnnouncement] = useState("");
  const [firstPinned, setFirstPinned] = useState(false);
  const [firstLocked, setFirstLocked] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [confirmMoves, setConfirmMoves] = useState(false);
  const [pendingMove, setPendingMove] = useState<{
    items: string[];
    move: SortableReorder;
  }>();

  function applyMove(next: string[], move: SortableReorder) {
    setItems(next);
    setLastMove(move);
  }

  return (
    <main style={{ padding: 16, maxWidth: 520 }}>
      <h1>Sortable list</h1>
      <p>
        Drag a handle, or use Space to pick up, arrow keys to move, and Space to
        drop. Swipe the row body to scroll.
      </p>
      <button
        type="button"
        disabled={!!pendingMove}
        onClick={() => setDisabled(!disabled)}
      >
        {disabled ? "Enable dragging" : "Disable dragging"}
      </button>
      <button
        type="button"
        disabled={!!pendingMove}
        onClick={() => {
          setItems(initial);
          setSelectedId("Item 1");
          setLastMove(undefined);
          setViewportVersion((version) => version + 1);
        }}
      >
        Reset order
      </button>
      <div data-testid="sortable-region">
        <SortableList
          items={items}
          getId={(item) => item}
          onReorder={(next, move) => {
            if (confirmMoves) setPendingMove({ items: next, move });
            else applyMove(next, move);
          }}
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
          disabled={disabled || !!pendingMove}
          isItemDisabled={(item, index) =>
            (firstLocked && item === "Item 1") || (firstPinned && index === 0)
          }
          canReorder={({ from, to }) => !firstPinned || (from > 0 && to > 0)}
          renderViewport={(ref, rows, { preview, cancel, getMoveProps }) => (
            <>
              <div
                key={viewportVersion}
                data-testid="sortable-viewport"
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
              <button type="button" disabled={!preview} onClick={cancel}>
                Cancel sort
              </button>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <select
                  aria-label="Item to move"
                  value={selectedId}
                  onChange={(event) => setSelectedId(event.currentTarget.value)}
                >
                  {items.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <button type="button" {...getMoveProps(selectedId, "up")}>
                  Move selected item up
                </button>
                <button type="button" {...getMoveProps(selectedId, "down")}>
                  Move selected item down
                </button>
              </div>
            </>
          )}
          renderItem={(
            item,
            index,
            {
              rowRef,
              motion,
              isDragging,
              layoutOffset,
              dropPosition,
              handleProps,
              moveUpProps,
              moveDownProps,
            },
          ) => (
            <li
              ref={rowRef}
              style={{ position: "relative", zIndex: isDragging ? 1 : 0 }}
            >
              {dropPosition && (
                <span
                  aria-hidden="true"
                  data-testid={`sortable-drop-${dropPosition}-${index}`}
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    height: 2,
                    backgroundColor: "currentColor",
                    pointerEvents: "none",
                    zIndex: 2,
                    transform: `translateY(${layoutOffset}px)`,
                    ...(dropPosition === "before" ? { top: 0 } : { bottom: 0 }),
                  }}
                />
              )}
              <div
                motion={motion}
                style={{
                  display: "flex",
                  alignItems: "center",
                  opacity: isDragging ? 0.85 : 1,
                  transform: layoutOffset
                    ? `translateY(${layoutOffset}px)`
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
                    {...moveUpProps}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${item} down`}
                    {...moveDownProps}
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
      <button type="button" onClick={() => setFirstPinned(!firstPinned)}>
        {firstPinned ? "Unpin first position" : "Pin first position"}
      </button>
      <button
        type="button"
        aria-pressed={confirmMoves}
        disabled={!!pendingMove}
        onClick={() => setConfirmMoves(!confirmMoves)}
      >
        Confirm moves
      </button>
      {pendingMove && (
        <div>
          <button
            type="button"
            onClick={() => {
              applyMove(pendingMove.items, pendingMove.move);
              setPendingMove(undefined);
            }}
          >
            Apply move
          </button>
          <button type="button" onClick={() => setPendingMove(undefined)}>
            Discard move
          </button>
        </div>
      )}
      <p
        role="status"
        data-testid="sortable-announcement"
        data-sort-reorder={lastMove ? JSON.stringify(lastMove) : undefined}
      >
        {announcement}
      </p>
    </main>
  );
}
