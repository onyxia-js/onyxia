import type { RowData } from "@tanstack/table-core";
import { Gestures, useGesture } from "one/gestures";
import { type KeyboardEvent, type PointerEvent, useRef } from "react";
import { arrayMove, closestRow } from "../sortable-list/geometry.ts";
import type { GridTable } from "./index.tsx";

type Commit = (delta: number, step: boolean) => void;

/** Binds a caller-owned button to column resizing or reordering by mouse, touch, or keyboard. */
export function useGridColumnHandle<T extends RowData>(
  table: GridTable<T>,
  columnId: string,
  action: "resize" | "reorder",
  direction: "ltr" | "rtl" = "ltr",
) {
  const column = table.getColumn(columnId);
  const disabled =
    !column ||
    column.columns.length > 0 ||
    !column.getIsVisible() ||
    (action === "reorder" &&
      Boolean(column.getIsPinned() || column.getIsGrouped()));
  const commit = useRef<Commit | undefined>(undefined);
  const mouse = useRef<{ id: number; x: number; commit: Commit } | null>(null);
  const capture = () => {
    if (disabled) return undefined;
    const apply = captureColumn(table, column, action);
    return (delta: number, step: boolean) =>
      apply(direction === "rtl" ? -delta : delta, step);
  };
  const ref = useGesture(
    disabled
      ? undefined
      : Gestures.pan({
          minDist: 6,
          maxPointers: 1,
          onStart: () => {
            if (!mouse.current) commit.current = capture();
          },
          onFinalize: (event, success) => {
            if (success && !disabled)
              commit.current?.(event.translation.x, false);
            commit.current = undefined;
          },
        }),
  );
  function cancelPointer(event: PointerEvent<HTMLButtonElement>) {
    if (mouse.current?.id === event.pointerId) mouse.current = null;
  }
  return {
    ref,
    disabled,
    "aria-label": `${action === "resize" ? "Resize" : "Move"} ${columnId}`,
    style: { touchAction: "none" as const },
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      const apply = capture();
      if (!apply) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      commit.current = undefined;
      mouse.current = { id: event.pointerId, x: event.clientX, commit: apply };
    },
    onPointerUp(event: PointerEvent<HTMLButtonElement>) {
      const active = mouse.current;
      if (active?.id !== event.pointerId) return;
      mouse.current = null;
      const delta = event.clientX - active.x;
      if (!disabled && Math.abs(delta) >= 6) active.commit(delta, false);
    },
    onLostPointerCapture: cancelPointer,
    onPointerCancel: cancelPointer,
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      if (event.key === "Escape") {
        commit.current = undefined;
        mouse.current = null;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        capture()?.(event.key === "ArrowLeft" ? -10 : 10, true);
      }
    },
  };
}

function captureColumn<T extends RowData>(
  table: GridTable<T>,
  column: NonNullable<ReturnType<GridTable<T>["getColumn"]>>,
  action: "resize" | "reorder",
): Commit {
  if (action === "resize") {
    const width = column.getSize();
    const min =
      column.columnDef.minSize ?? table.options.defaultColumn?.minSize ?? 20;
    const max =
      column.columnDef.maxSize ??
      table.options.defaultColumn?.maxSize ??
      Number.MAX_SAFE_INTEGER;
    return (delta) => {
      if (
        !Number.isFinite(delta) ||
        table.getColumn(column.id)?.getSize() !== width
      )
        return;
      table.setColumnSizing((old) => ({
        ...old,
        [column.id]: Math.min(max, Math.max(min, width + delta)),
      }));
    };
  }

  const movable = () =>
    table.getCenterVisibleLeafColumns().filter((item) => !item.getIsGrouped());
  const columns = movable();
  const ids = columns.map((item) => item.id);
  const from = ids.indexOf(column.id);
  let x = 0;
  const centers = columns.map((item) => {
    const size = item.getSize();
    x += size;
    return x - size / 2;
  });
  return (delta, step) => {
    const current = movable();
    const center = centers[from];
    if (
      center === undefined ||
      !Number.isFinite(delta) ||
      current.length !== ids.length ||
      current.some((item, index) => item.id !== ids[index])
    )
      return;

    const target =
      ids[
        step
          ? from + Math.sign(delta)
          : closestRow(centers, from, center + delta)
      ];
    if (!target || target === column.id) return;
    const order = table.getAllLeafColumns().map((item) => item.id);
    table.setColumnOrder(
      arrayMove(order, order.indexOf(column.id), order.indexOf(target)),
    );
  };
}
