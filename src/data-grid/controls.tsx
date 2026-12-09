import type { Header, RowData } from "@tanstack/table-core";
import { isValidElement, type ReactNode, useState } from "react";
import { getGridColumnSteps, useGridColumnHandle } from "./column-handle.ts";
import type { DataGridColumnFilter, GridTable } from "./index.tsx";
import type { dataGridFeatures } from "./model.ts";

export function HeaderActions<T extends RowData>({
  header,
  table,
  filters,
  direction,
  renderFilter,
  resize,
  reorder,
}: {
  header: Header<typeof dataGridFeatures, T, unknown>;
  table: GridTable<T>;
  filters?: boolean;
  direction: "ltr" | "rtl";
  renderFilter?: (
    filter: DataGridColumnFilter<T>,
    defaults: ReactNode,
  ) => ReactNode;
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
      {leaf && (filters || renderFilter) && column.getCanFilter() && (
        <ColumnFilter column={column} table={table} render={renderFilter} />
      )}
      {leaf && resize && (
        <ColumnHandle
          table={table}
          columnId={column.id}
          direction={direction}
          action="resize"
        />
      )}
      {leaf && reorder && !column.getIsPinned() && !column.getIsGrouped() && (
        <ColumnHandle
          table={table}
          columnId={column.id}
          direction={direction}
          action="reorder"
        />
      )}
    </>
  );
}

function ColumnFilter<T extends RowData>({
  column,
  table,
  render,
}: {
  column: DataGridColumnFilter<T>["column"];
  table: GridTable<T>;
  render?: (filter: DataGridColumnFilter<T>, defaults: ReactNode) => ReactNode;
}) {
  const value = column.getFilterValue();
  function setValue(next: unknown) {
    column.setFilterValue(next);
    table.setPageIndex(0);
  }
  const defaults = (
    <input
      aria-label={`Filter ${column.id}`}
      value={String(value ?? "")}
      onChange={(event) => setValue(event.currentTarget.value || undefined)}
    />
  );
  return render ? render({ column, value, setValue }, defaults) : defaults;
}

function ColumnHandle<T extends RowData>({
  table,
  columnId,
  direction,
  action,
}: {
  table: GridTable<T>;
  columnId: string;
  direction: "ltr" | "rtl";
  action: "resize" | "reorder";
}) {
  const bindings = useGridColumnHandle(table, columnId, action, direction);
  return (
    <button type="button" {...bindings}>
      {bindings["aria-label"]}
    </button>
  );
}

export function SortSettings<T extends RowData>({
  table,
}: {
  table: GridTable<T>;
}) {
  const [expanded, setExpanded] = useState(false);
  const columns = table
    .getAllLeafColumns()
    .filter((column) => column.getCanSort());
  if (!columns.length) return null;
  const canRemove =
    (table.options.enableSortingRemoval ?? true) &&
    (table.store.get().sorting.length <= 1 ||
      (table.options.enableMultiRemove ?? true));
  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        Sort columns
      </button>
      {expanded && (
        <div>
          {columns.map((column) => {
            const header = column.columnDef.header;
            const label = typeof header === "string" ? header : column.id;
            const sort = column.getIsSorted();
            const priority = column.getSortIndex() + 1;
            return (
              <div key={column.id}>
                <span>
                  {label}
                  {sort ? ` (priority ${priority})` : ""}
                </span>{" "}
                <button
                  type="button"
                  aria-label={`Sort ${label} ascending`}
                  aria-pressed={sort === "asc"}
                  onClick={() => column.toggleSorting(false, true)}
                >
                  Ascending
                </button>
                <button
                  type="button"
                  aria-label={`Sort ${label} descending`}
                  aria-pressed={sort === "desc"}
                  onClick={() => column.toggleSorting(true, true)}
                >
                  Descending
                </button>
                {canRemove && (
                  <button
                    type="button"
                    aria-label={`Remove ${label} sort`}
                    disabled={!sort}
                    onClick={() => column.clearSorting()}
                  >
                    Remove
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ColumnSettings<T extends RowData>({
  table,
  direction,
  resize,
  reorder,
}: {
  table: GridTable<T>;
  direction: "ltr" | "rtl";
  resize?: boolean;
  reorder?: boolean;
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
          {resize && col.getIsVisible() && (
            <ColumnSteps table={table} columnId={col.id} action="resize" />
          )}
          {reorder &&
            col.getIsVisible() &&
            !col.getIsGrouped() &&
            !col.getIsPinned() && (
              <ColumnSteps table={table} columnId={col.id} action="reorder" />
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
                Pin {col.id} {direction === "rtl" ? "right" : "left"}
              </button>
              <button
                type="button"
                aria-pressed={col.getIsPinned() === "end"}
                onClick={() =>
                  col.pin(col.getIsPinned() === "end" ? false : "end")
                }
              >
                Pin {col.id} {direction === "rtl" ? "left" : "right"}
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

function ColumnSteps<T extends RowData>({
  table,
  columnId,
  action,
}: {
  table: GridTable<T>;
  columnId: string;
  action: "resize" | "reorder";
}) {
  const { decrease, increase } = getGridColumnSteps(table, columnId, action);
  const resize = action === "resize";
  const width = table.getColumn(columnId)?.getSize();
  return (
    <>
      <button
        type="button"
        disabled={!decrease}
        aria-label={
          resize
            ? `Narrow ${columnId}, current width ${width} pixels`
            : `Move ${columnId} earlier`
        }
        onClick={decrease}
      >
        {resize ? "Narrow" : "Move earlier"}
      </button>
      <button
        type="button"
        disabled={!increase}
        aria-label={
          resize
            ? `Widen ${columnId}, current width ${width} pixels`
            : `Move ${columnId} later`
        }
        onClick={increase}
      >
        {resize ? "Widen" : "Move later"}
      </button>
    </>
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
