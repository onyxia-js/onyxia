import { Gestures, type GestureEvent, useGesture } from "one/gestures";
import { useValue } from "one/values";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { arrayMove, closestRow, edgeOffset } from "./geometry.ts";

/** Configuration for a controlled vertical list. */
export interface SortableListProps<T> {
  /** Items in the order supplied by the caller. */
  items: readonly T[];
  /** Returns a unique, stable string for each item. */
  getId: (item: T) => string;
  /** Renders the row contents alongside the drag handle. */
  renderItem: (item: T, index: number) => ReactNode;
  /** Gives the drag handle an item-specific accessible name. */
  getHandleLabel: (item: T) => string;
  /** Receives a new array after a successful drop that changed the order. */
  onReorder: (items: T[]) => void;
  /** Scroll viewport height in CSS pixels. */
  height: number;
  /** Disables new drags and cancels a drag already in progress. */
  disabled?: boolean;
}

type Drag = {
  ids: string[];
  id: string;
  center: number;
  from: number;
  to: number;
  centers: number[];
  startOffset: number;
  maxOffset: number;
  translation: number;
  pointerY: number;
};

/** Renders a vertical list with dedicated drag handles and edge auto-scroll. */
export function SortableList<T>({
  items,
  getId,
  renderItem,
  getHandleLabel,
  onReorder,
  height,
  disabled = false,
}: SortableListProps<T>) {
  const ids = items.map(getId);
  const viewport = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<string, HTMLLIElement>());
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);
  const translateY = useValue(0);
  const [preview, setPreview] = useState<{ id: string; target: string } | null>(
    null,
  );

  function cancel() {
    if (!drag.current) return;
    drag.current = null;
    cancelAnimationFrame(frame.current);
    translateY.set(0);
    setPreview(null);
  }

  useLayoutEffect(() => {
    const active = drag.current;
    if (
      active &&
      (disabled ||
        ids.length !== active.ids.length ||
        ids.some((id, index) => id !== active.ids[index]))
    ) {
      cancel();
    }
  });

  useLayoutEffect(() => () => cancelAnimationFrame(frame.current), []);

  function update(active: Drag, offset: number) {
    const displacement = active.translation + offset - active.startOffset;
    translateY.set(displacement);
    const to = closestRow(
      active.centers,
      active.from,
      active.center + displacement,
    );
    const target = active.ids[to];
    if (target !== undefined && to !== active.to) {
      active.to = to;
      setPreview({ id: active.id, target });
    }
  }

  function start(id: string, event: GestureEvent) {
    const view = viewport.current;
    if (disabled || drag.current || !view || rows.current.size !== ids.length)
      return;
    const from = ids.indexOf(id);
    if (from < 0) return;
    const centers: number[] = [];
    for (const key of ids) {
      const rect = rows.current.get(key)?.getBoundingClientRect();
      if (!rect) return;
      centers.push(rect.top + rect.height / 2);
    }
    const center = centers[from];
    if (center === undefined) return;
    const active: Drag = {
      ids,
      id,
      center,
      from,
      to: from,
      centers,
      startOffset: view.scrollTop,
      maxOffset: Math.max(0, view.scrollHeight - view.clientHeight),
      translation: event.translation.y,
      pointerY: event.windowY,
    };
    drag.current = active;
    setPreview({ id, target: id });
    update(active, view.scrollTop);

    function tick() {
      if (drag.current !== active || !view) return;
      const bounds = view.getBoundingClientRect();
      const offset = view.scrollTop;
      const next = edgeOffset(
        active.pointerY - bounds.top,
        bounds.height,
        offset,
        active.maxOffset,
      );
      if (next !== offset) view.scrollTop = next;
      update(active, view.scrollTop);
      frame.current = requestAnimationFrame(tick);
    }

    frame.current = requestAnimationFrame(tick);
  }

  function move(id: string, event: GestureEvent) {
    const active = drag.current;
    if (!active || active.id !== id || !viewport.current) return;
    active.translation = event.translation.y;
    active.pointerY = event.windowY;
    update(active, viewport.current.scrollTop);
  }

  function finish(id: string, event: GestureEvent, success: boolean) {
    const active = drag.current;
    if (!active || active.id !== id) return;
    if (success) move(id, event);
    cancel();
    if (success && active.from !== active.to) {
      onReorder(arrayMove(items, active.from, active.to));
    }
  }

  return (
    <div
      ref={viewport}
      style={{ height, overflowY: "auto", overflowX: "hidden" }}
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
        {ids.map((id, index) => {
          // ids is derived from items in the same render.
          const item = items[index] as T;
          const active = preview?.id === id;
          return (
            <li
              key={id}
              ref={(node) => {
                if (node) rows.current.set(id, node);
                else rows.current.delete(id);
              }}
              style={{ position: "relative", zIndex: active ? 1 : 0 }}
            >
              <div
                motion={active ? { translateY } : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  opacity: active ? 0.85 : 1,
                  boxShadow:
                    preview?.target === id && !active
                      ? "inset 0 0 0 2px currentColor"
                      : undefined,
                }}
              >
                <DragHandle
                  label={getHandleLabel(item)}
                  disabled={disabled}
                  onCancel={cancel}
                  onStart={(event) => start(id, event)}
                  onChange={(event) => move(id, event)}
                  onEnd={(event, success) => finish(id, event, success)}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  {renderItem(item, index)}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function DragHandle({
  label,
  disabled,
  onCancel,
  onStart,
  onChange,
  onEnd,
}: {
  label: string;
  disabled: boolean;
  onCancel: () => void;
  onStart: (event: GestureEvent) => void;
  onChange: (event: GestureEvent) => void;
  onEnd: (event: GestureEvent, success: boolean) => void;
}) {
  const ref = useGesture(
    disabled
      ? undefined
      : Gestures.pan({
          minDist: 6,
          maxPointers: 1,
          onStart,
          onChange,
          onFinalize: onEnd,
        }),
  );
  return (
    <button
      type="button"
      ref={ref}
      disabled={disabled}
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
      }}
      style={{
        touchAction: disabled ? "auto" : "none",
        cursor: "grab",
        minHeight: 44,
        minWidth: 48,
      }}
    >
      Drag
    </button>
  );
}
