import type { VirtualListHandle } from "one";
import type { DataGridHandle } from "./index.tsx";
import {
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
  useRef,
} from "react";

export function useGridKeyboard(
  enabled: boolean,
  direction: "ltr" | "rtl",
  top: readonly { id: string }[],
  center: readonly { id: string }[],
  bottom: readonly { id: string }[],
  columns: readonly { id: string }[],
  list: RefObject<VirtualListHandle | null>,
  scrollToColumn: DataGridHandle["scrollToColumn"],
) {
  const nodes = useRef(new Map<string, HTMLDivElement>());
  const pending = useRef<string | null>(null);
  const rows = enabled ? [...top, ...center, ...bottom] : [];
  const keyFor = (row: string, column: string) => JSON.stringify([row, column]);

  function focusCell(node: HTMLDivElement, columnId: string) {
    node.focus();
    scrollToColumn(columnId, { animated: false });
  }

  function focusAt(rowIndex: number, columnIndex: number) {
    const row = rows[rowIndex];
    const column = columns[columnIndex];
    if (!row || !column) return;
    const id = keyFor(row.id, column.id);
    const node = nodes.current.get(id);
    pending.current = null;
    if (node) {
      focusCell(node, column.id);
    } else if (
      list.current &&
      rowIndex >= top.length &&
      rowIndex < top.length + center.length
    ) {
      pending.current = id;
      list.current.scrollToIndex({
        index: rowIndex - top.length,
        animated: false,
      });
    }
  }

  return {
    enter(event: KeyboardEvent<HTMLDivElement>) {
      if (
        event.target !== event.currentTarget ||
        (event.key !== "Enter" && event.key !== "ArrowDown")
      )
        return;
      event.preventDefault();
      focusAt(0, 0);
    },
    leave(event: FocusEvent<HTMLDivElement>) {
      if (
        event.relatedTarget &&
        !event.currentTarget.contains(event.relatedTarget)
      ) {
        pending.current = null;
      }
    },
    cell(row: string, column: string) {
      if (!enabled) return {};
      const id = keyFor(row, column);
      return {
        tabIndex: -1,
        ref(node: HTMLDivElement | null) {
          if (!node) {
            nodes.current.delete(id);
            return;
          }
          nodes.current.set(id, node);
          if (pending.current === id) {
            pending.current = null;
            focusCell(node, column);
          }
        },
        onFocus(event: FocusEvent<HTMLDivElement>) {
          if (event.target === event.currentTarget) pending.current = null;
        },
        onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
          if (
            event.target !== event.currentTarget ||
            event.altKey ||
            event.metaKey ||
            event.shiftKey
          )
            return;
          const rowIndex = rows.findIndex((item) => item.id === row);
          const columnIndex = columns.findIndex((item) => item.id === column);
          let nextRow = rowIndex;
          let nextColumn = columnIndex;
          switch (event.key) {
            case "ArrowUp":
              nextRow--;
              break;
            case "ArrowDown":
              nextRow++;
              break;
            case "ArrowLeft":
              nextColumn += direction === "rtl" ? 1 : -1;
              break;
            case "ArrowRight":
              nextColumn += direction === "rtl" ? -1 : 1;
              break;
            case "Home":
              nextColumn = 0;
              if (event.ctrlKey) nextRow = 0;
              break;
            case "End":
              nextColumn = columns.length - 1;
              if (event.ctrlKey) nextRow = rows.length - 1;
              break;
            default:
              return;
          }
          event.preventDefault();
          focusAt(nextRow, nextColumn);
        },
      };
    },
  };
}
