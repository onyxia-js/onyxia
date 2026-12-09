import type { Header, RowData } from "@tanstack/table-core";
import { isValidElement, type ReactNode, useEffect, useState } from "react";
import { getGridColumnSteps, useGridColumnHandle } from "./column-handle.ts";
import type { DataGridColumnFilter, GridTable } from "./index.tsx";
import { useGridMessages } from "./messages.ts";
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
  const labels = useGridMessages();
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
          {sort ? labels.sorted(sort) : ""}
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
  const labels = useGridMessages();
  const value = column.getFilterValue();
  function setValue(next: unknown) {
    column.setFilterValue(next);
    table.setPageIndex(0);
  }
  const defaults = (
    <input
      aria-label={labels.filter(column.id)}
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
  const labels = useGridMessages();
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
        {labels.sortColumns}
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
                  {sort ? labels.sortPriority(priority) : ""}
                </span>{" "}
                <button
                  type="button"
                  aria-label={labels.sortColumn(label, "asc")}
                  aria-pressed={sort === "asc"}
                  onClick={() => column.toggleSorting(false, true)}
                >
                  {labels.sortDirection("asc")}
                </button>
                <button
                  type="button"
                  aria-label={labels.sortColumn(label, "desc")}
                  aria-pressed={sort === "desc"}
                  onClick={() => column.toggleSorting(true, true)}
                >
                  {labels.sortDirection("desc")}
                </button>
                {canRemove && (
                  <button
                    type="button"
                    aria-label={labels.removeColumnSort(label)}
                    disabled={!sort}
                    onClick={() => column.clearSorting()}
                  >
                    {labels.removeSort}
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
  const labels = useGridMessages();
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
              {labels.visibility(col.id, col.getIsVisible())}
            </button>
          )}
          {col.getCanGroup() && (
            <button
              type="button"
              aria-pressed={col.getIsGrouped()}
              onClick={() => col.toggleGrouping()}
            >
              {labels.groupColumn(col.id)}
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
                {labels.pinColumn(
                  col.id,
                  direction === "rtl" ? "right" : "left",
                )}
              </button>
              <button
                type="button"
                aria-pressed={col.getIsPinned() === "end"}
                onClick={() =>
                  col.pin(col.getIsPinned() === "end" ? false : "end")
                }
              >
                {labels.pinColumn(
                  col.id,
                  direction === "rtl" ? "left" : "right",
                )}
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
        {labels.resetColumns}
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
  const labels = useGridMessages();
  const { decrease, increase } = getGridColumnSteps(table, columnId, action);
  const width = table.getColumn(columnId)?.getSize() ?? 0;
  return (
    <>
      <button
        type="button"
        disabled={!decrease}
        aria-label={labels.columnStepLabel(columnId, action, false, width)}
        onClick={decrease}
      >
        {labels.columnStep(action, false)}
      </button>
      <button
        type="button"
        disabled={!increase}
        aria-label={labels.columnStepLabel(columnId, action, true, width)}
        onClick={increase}
      >
        {labels.columnStep(action, true)}
      </button>
    </>
  );
}

export function Pagination<T extends RowData>({
  table,
  pageSizeOptions = [10, 25, 50],
  disabled = false,
  hasNextPage,
  pageNavigation,
}: {
  table: GridTable<T>;
  pageSizeOptions?: readonly number[];
  disabled?: boolean;
  hasNextPage?: boolean;
  pageNavigation?: boolean;
}) {
  const labels = useGridMessages();
  const { pageIndex, pageSize } = table.store.get().pagination;
  const pageCount = table.getPageCount();
  const hasKnownTotal =
    !table.options.manualPagination ||
    table.options.rowCount != null ||
    table.options.pageCount != null;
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
        {labels.previousPage}
      </button>
      <span role="status" data-testid="data-grid-page">
        {labels.page(pageIndex + 1)}
      </span>
      <button
        type="button"
        onClick={() => table.nextPage()}
        disabled={disabled || !(hasNextPage ?? table.getCanNextPage())}
      >
        {labels.nextPage}
      </button>
      {pageNavigation &&
        hasKnownTotal &&
        Number.isSafeInteger(pageCount) &&
        pageCount > 1 && (
          <PageNavigation
            pageIndex={pageIndex}
            pageCount={pageCount}
            disabled={disabled}
            setPageIndex={(index) => table.setPageIndex(index)}
          />
        )}
      <select
        aria-label={labels.rowsPerPage}
        disabled={disabled}
        value={pageSize}
        onChange={(event) =>
          table.setPageSize(Number(event.currentTarget.value))
        }
      >
        {sizes.map((size) => (
          <option key={size} value={size}>
            {labels.pageSize(size)}
          </option>
        ))}
      </select>
    </div>
  );
}

function PageNavigation({
  pageIndex,
  pageCount,
  disabled,
  setPageIndex,
}: {
  pageIndex: number;
  pageCount: number;
  disabled: boolean;
  setPageIndex: (index: number) => void;
}) {
  const labels = useGridMessages();
  const [draft, setDraft] = useState<{ pageIndex: number; text: string }>();
  useEffect(() => {
    setDraft((previous) =>
      previous?.pageIndex === pageIndex ? previous : undefined,
    );
  }, [pageIndex]);
  const text =
    draft?.pageIndex === pageIndex ? draft.text : String(pageIndex + 1);
  const page = Number(text);
  const canJump =
    !disabled &&
    /^\d+$/.test(text) &&
    Number.isSafeInteger(page) &&
    page >= 1 &&
    page <= pageCount &&
    page !== pageIndex + 1;
  function jump() {
    if (!canJump) return;
    setPageIndex(page - 1);
  }
  return (
    <>
      <button
        type="button"
        disabled={disabled || pageIndex === 0}
        onClick={() => setPageIndex(0)}
      >
        {labels.firstPage}
      </button>
      <button
        type="button"
        disabled={disabled || pageIndex >= pageCount - 1}
        onClick={() => setPageIndex(pageCount - 1)}
      >
        {labels.lastPage}
      </button>
      <input
        aria-label={labels.jumpToPage}
        inputMode="numeric"
        value={text}
        disabled={disabled}
        onChange={(event) =>
          setDraft({ pageIndex, text: event.currentTarget.value })
        }
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          jump();
        }}
      />
      <button type="button" disabled={!canJump} onClick={jump}>
        {labels.goToPage}
      </button>
      <span>{labels.pageCount(pageCount)}</span>
    </>
  );
}
