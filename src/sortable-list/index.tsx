import { Gestures, type GestureEvent, useGesture } from "one/gestures";
import { useValue } from "one/values";
import {
  type KeyboardEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { arrayMove, closestRow, edgeOffset } from "./geometry.ts";

/** Configuration for a controlled vertical list. */
export interface SortableListProps<T> {
  /** Items in the order supplied by the caller. */
  items: readonly T[];
  /** Returns a unique, stable string for each item. */
  getId: (item: T) => string;
  /** Renders the scroll container. Attach the ref and provide a bounded vertical scrolling area. */
  renderViewport: (
    ref: (node: HTMLElement | null) => void,
    rows: ReactNode,
  ) => ReactNode;
  /** Renders a row. Attach the measurement ref to the outer row and motion to its inner content. */
  renderItem: (
    item: T,
    index: number,
    bindings: SortableRowBindings,
  ) => ReactNode;
  /** Receives a new array after a successful drop that changed the order. */
  onReorder: (items: T[]) => void;
  /** Disables new drags and cancels a drag already in progress. */
  disabled?: boolean;
}

/** Behavior and state to bind to caller-owned row and handle elements. */
export interface SortableRowBindings {
  /** Attach to the outer row, which stays in the list layout during a drag. */
  rowRef: (node: HTMLElement | null) => void;
  /** Pass to the One motion prop on the inner row content. */
  motion?: { translateY: ReturnType<typeof useValue<number>> };
  /** Whether this is the row being dragged. */
  isDragging: boolean;
  /** Whether closest-center collision currently selects this row. */
  isOver: boolean;
  /** Bind these props to an accessible handle and merge the supplied touch-action style. */
  handleProps: SortableHandleProps;
}

/** Gesture and cancellation bindings for a caller-owned handle. */
export interface SortableHandleProps {
  /** Attach to the handle element. */
  ref: ReturnType<typeof useGesture>;
  /** Reflect the list's disabled state on the handle. */
  disabled: boolean;
  /** Preserves touch drag versus scroll arbitration. */
  style: { touchAction: "auto" | "none" };
  /** Handles Escape on the focused handle. */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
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

/** Provides controlled vertical sorting, drag handles, and edge auto-scroll through render callbacks. */
export function SortableList<T>({
  items,
  getId,
  renderItem,
  renderViewport,
  onReorder,
  disabled = false,
}: SortableListProps<T>) {
  const ids = items.map(getId);
  const viewport = useRef<HTMLElement | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());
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

  return renderViewport(
    (node) => {
      viewport.current = node;
    },
    items.map((item, index) => {
      const id = getId(item);
      const isDragging = preview?.id === id;
      return (
        <SortableRow
          key={id}
          disabled={disabled}
          onStart={(event) => start(id, event)}
          onChange={(event) => move(id, event)}
          onEnd={(event, success) => finish(id, event, success)}
          onCancel={cancel}
          render={(handleProps) =>
            renderItem(item, index, {
              rowRef: (node) => {
                if (node) rows.current.set(id, node);
                else rows.current.delete(id);
              },
              motion: isDragging ? { translateY } : undefined,
              isDragging,
              isOver: preview?.target === id,
              handleProps,
            })
          }
        />
      );
    }),
  );
}

function SortableRow({
  disabled,
  onCancel,
  onStart,
  onChange,
  onEnd,
  render,
}: {
  disabled: boolean;
  onCancel: () => void;
  onStart: (event: GestureEvent) => void;
  onChange: (event: GestureEvent) => void;
  onEnd: (event: GestureEvent, success: boolean) => void;
  render: (props: SortableHandleProps) => ReactNode;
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
  return render({
    ref,
    disabled,
    style: { touchAction: disabled ? "auto" : "none" },
    onKeyDown: (event) => {
      if (event.key === "Escape") onCancel();
    },
  });
}
