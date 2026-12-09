import type { Header, RowData } from "@tanstack/table-core";
import { isValidElement } from "react";
import { useGridColumnHandle } from "./column-handle.ts";
import type { GridTable } from "./index.tsx";
import type { dataGridFeatures } from "./model.ts";

export function HeaderActions<T extends RowData>({
  header,
  table,
  filters,
  resize,
  reorder,
}: {
  header: Header<typeof dataGridFeatures, T, unknown>;
  table: GridTable<T>;
  filters?: boolean;
  resize?: boolean;
  reorder?: boolean;
}) {
  const column = header.column;
  const template = column.columnDef.header;
  const title =
    typeof template === "function"
      ? template(header.getContext())
      : (template ?? column.id);
  const leaf = column.columns.length === 0;
  const sort = column.getIsSorted();
  return (
    <>
      {column.getCanSort() ? (
        <button
          type="button"
          onClick={(event) => column.toggleSorting(undefined, event.shiftKey)}
        >
          {isValidElement(title) ? title : String(title ?? column.id)}
          {sort ? (sort === "asc" ? " (ascending)" : " (descending)") : ""}
        </button>
      ) : isValidElement(title) ? (
        title
      ) : (
        String(title ?? column.id)
      )}
      {leaf && filters && column.getCanFilter() && (
        <input
          aria-label={`Filter ${column.id}`}
          value={String(column.getFilterValue() ?? "")}
          onChange={(event) => {
            column.setFilterValue(event.currentTarget.value || undefined);
            table.setPageIndex(0);
          }}
        />
      )}
      {leaf && resize && (
        <ColumnHandle table={table} columnId={column.id} action="resize" />
      )}
      {leaf && reorder && !column.getIsPinned() && !column.getIsGrouped() && (
        <ColumnHandle table={table} columnId={column.id} action="reorder" />
      )}
    </>
  );
}

function ColumnHandle<T extends RowData>({
  table,
  columnId,
  action,
}: {
  table: GridTable<T>;
  columnId: string;
  action: "resize" | "reorder";
}) {
  const bindings = useGridColumnHandle(table, columnId, action);
  return (
    <button type="button" {...bindings}>
      {bindings["aria-label"]}
    </button>
  );
}

export function ColumnSettings<T extends RowData>({
  table,
}: {
  table: GridTable<T>;
}) {
  return (
    <div>
      {table.getAllLeafColumns().map((col) => (
        <div key={col.id}>
          <span>{col.id} </span>
          {col.getCanHide() && (
            <button
              type="button"
              aria-pressed={!col.getIsVisible()}
              onClick={() => col.toggleVisibility()}
            >
              {col.getIsVisible() ? "Hide" : "Show"} {col.id}
            </button>
          )}
          {col.getCanGroup() && (
            <button
              type="button"
              aria-pressed={col.getIsGrouped()}
              onClick={() => col.toggleGrouping()}
            >
              Group {col.id}
            </button>
          )}
          {col.getCanPin() && (
            <>
              <button
                type="button"
                aria-pressed={col.getIsPinned() === "start"}
                onClick={() =>
                  col.pin(col.getIsPinned() === "start" ? false : "start")
                }
              >
                Pin {col.id} left
              </button>
              <button
                type="button"
                aria-pressed={col.getIsPinned() === "end"}
                onClick={() =>
                  col.pin(col.getIsPinned() === "end" ? false : "end")
                }
              >
                Pin {col.id} right
              </button>
            </>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          table.resetColumnOrder();
          table.resetColumnVisibility();
          table.resetColumnSizing();
          table.resetColumnPinning();
          table.resetGrouping();
        }}
      >
        Reset columns
      </button>
    </div>
  );
}

export function Pagination<T extends RowData>({
  table,
  pageSizeOptions = [10, 25, 50],
  disabled = false,
  hasNextPage,
}: {
  table: GridTable<T>;
  pageSizeOptions?: readonly number[];
  disabled?: boolean;
  hasNextPage?: boolean;
}) {
  const { pageIndex, pageSize } = table.store.get().pagination;
  const sizes = [
    ...new Set([
      ...pageSizeOptions.filter(
        (size) => Number.isSafeInteger(size) && size > 0,
      ),
      pageSize,
    ]),
  ].sort((a, b) => a - b);
  return (
    <div>
      <button
        type="button"
        onClick={() => table.previousPage()}
        disabled={disabled || !table.getCanPreviousPage()}
      >
        Previous page
      </button>
      <span role="status">Page {pageIndex + 1}</span>
      <button
        type="button"
        onClick={() => table.nextPage()}
        disabled={disabled || !(hasNextPage ?? table.getCanNextPage())}
      >
        Next page
      </button>
      <select
        aria-label="Rows per page"
        disabled={disabled}
        value={pageSize}
        onChange={(event) =>
          table.setPageSize(Number(event.currentTarget.value))
        }
      >
        {sizes.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    </div>
  );
}
