/** biome-ignore-all lint/a11y/useSemanticElements: VirtualList inserts scroll and measurement wrappers that require ARIA table roles. */
/** biome-ignore-all lint/a11y/useFocusableInteractive: Table rows and headers delegate focus to their controls. */
import type { Cell, Header, Row, RowData } from '@tanstack/table-core'
import type { VirtualListHandle, VirtualListProps } from 'one'
import { Checkbox, Scroll, VirtualList } from 'one/ui'
import { useValue, Values } from 'one/values'
import {
  type ComponentRef,
  isValidElement,
  type ReactNode,
  type Ref,
  useCallback,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import type {
  SortableEvent,
  SortableHandleProps,
  SortableReorder,
  SortableRowBindings,
} from '../sortable-list/index.tsx'

import { useBodyColumns } from './body-columns.ts'
import type { GridCellAddress } from './cell-editor.ts'
import { columnRevealOffset } from './column-reveal.ts'
import { getGridHiddenSorts, type GridHiddenSort } from './column-sort.ts'
import {
  ActiveColumnFilter,
  ColumnSettings,
  HeaderActions,
  Pagination,
  SortSettings,
} from './controls.tsx'

import { ColumnFilterDraftContext } from './range-draft.ts'
import { getGridEmptyState, type GridEmptyState } from './empty-state.ts'
import {
  canSetGridSearch,
  getGridActiveColumnFilters,
  getGridFilters,
  getGridHiddenFilters,
  type GridActiveColumnFilter,
  type GridFilters,
  type GridHiddenFilter,
} from './filters.ts'

import { gridHeaderRows } from './header-rows.ts'
import {
  actionsKeyboardColumn,
  type GridKeyboardColumn,
  selectionKeyboardColumn,
  useGridKeyboard,
} from './keyboard.ts'

import { getGridLoadMore } from './load-more.ts'
import {
  type DataGridMessages,
  defaultGridMessages,
  GridMessagesContext,
} from './messages.ts'

import {
  type DataGridOptions,
  type dataGridFeatures,
  useGridTable,
} from './model.ts'

import { getGridPageSelection } from './page-selection.ts'
import { getExpandedGridPageRange, getGridPagination } from './pagination.ts'

import { type GridSearchDraft, useGridSearchDraft } from './search-draft.ts'
import { getGridRefresh } from './refresh.ts'

import { gridResultViewChanged } from './result-view.ts'
import { getGridRowOrder, requestGridRowMove } from './row-reorder.ts'
import { SortableGridBody } from './sortable-body.tsx'

import {
  getGridExpansionControls,
  getGridRowExpansion,
  type GridExpansionControls,
  type GridRowExpansion,
} from './row-expansion.ts'

import { RowMoveControls } from './row-move-controls.tsx'
import { getGridRowPinning } from './row-pinning.ts'
import {
  getGridRowSelection,
  getGridSelection,
  setGridRowRangeSelected,
} from './selection.ts'

/** Matches boolean cells exactly, preserving false as a selected filter value. */
export { gridBooleanFilter } from './boolean-filter.ts'
/** Reads available facet counts and selection for a column. */
export { getGridColumnFacets } from './facets.ts'
/** Search results and scoped actions for counted facet choices. */
export type { GridFacetSearch } from './facets.ts'
/** Shares facet search results and bulk-action availability with custom controls. */
export { getGridFacetSearch } from './facets.ts'
/** Matches scalar cells against the selected facet values. */
export { gridFacetFilter } from './facets.ts'
/** Calendar-date bounds for the date range filter. */
export type { GridDateRange } from './date-range.ts'
/** Matches ISO calendar dates against inclusive bounds. */
export { gridDateRangeFilter } from './date-range.ts'
/** Validates user-entered ISO calendar-date bounds. */
export { parseGridDateRange } from './date-range.ts'
/** Gets load-more availability and actions without rendering UI. */
export { getGridLoadMore } from './load-more.ts'
/** Reads the refresh action without rendering UI. */
export { getGridRefresh } from './refresh.ts'
/** Gets available manual moves for a row in the client-owned data order. */
export { getGridRowSteps } from './row-reorder.ts'
/** Reads visibility, grouping, logical pinning, and width controls for a column. */
export { getGridColumnSettings } from './column-settings.ts'
/** Restores initial order, visibility, sizing, pinning, and grouping. */
export { resetGridColumnSettings } from './column-settings.ts'
/** Reads row pinning controls when the model allows pinning. */
export { getGridRowPinning } from './row-pinning.ts'
/** Versioned snapshot of pinned row IDs and order. */
export type { SavedGridRowPinning } from './row-pinning.ts'
/** Captures pins for app-owned persistence. */
export { captureGridRowPinning } from './row-pinning.ts'
/** Resolves pins without changing the current grid. */
export { resolveGridRowPinning } from './row-pinning.ts'
/** Gets selection controls for a row, including mixed state for descendants. */
export { getGridRowSelection } from './selection.ts'
/** Selects a displayed range without affecting IDs outside it. */
export { setGridRowRangeSelected } from './selection.ts'
/** Gets selection across pages, including IDs whose rows are not loaded. */
export { getGridSelection } from './selection.ts'
/** Projection of an all-matching selection onto the loaded grid rows. */
export type { GridMatchingSelection } from './matching-selection.ts'
/** Builds loaded selection state and an exclusion updater for a server query. */
export { getGridMatchingSelection } from './matching-selection.ts'
/** Gets pagination controls for either a known total or a cursor-backed table. */
export { getGridPagination } from './pagination.ts'
/** Locates a row's page in the current client-side results. */
export { getGridRowPage } from './pagination.ts'
/** Headless visibility and element bindings for grid disclosures. */
export type { GridDisclosure } from './disclosure.ts'
/** Shares disclosure visibility and focus behavior with custom panels. */
export { useGridDisclosure } from './disclosure.ts'
/** Editable width input state and actions. */
export type { GridColumnWidthDraft } from './column-width-draft.ts'
/** Shares column width editing and validation with custom controls. */
export { useGridColumnWidthDraft } from './column-width-draft.ts'
/** Editable jump-to-page input state and actions. */
export type { GridPageJumpDraft } from './page-jump-draft.ts'
/** Shares page jump validation and reset behavior with custom controls. */
export { useGridPageJumpDraft } from './page-jump-draft.ts'
/** Search state and actions for an app-owned filter toolbar. */
export type { GridFilters } from './filters.ts'
/** Gets the search and filter reset bindings without rendering UI. */
export { getGridFilters } from './filters.ts'
/** State and actions for a debounced search input. */
export type { GridSearchDraft } from './search-draft.ts'
/** Binds an app-owned search draft to its applied value. */
export { useGridSearchDraft } from './search-draft.ts'
/** Applied column filter and its independent clear action. */
export type { GridActiveColumnFilter } from './filters.ts'
/** Lists applied column filters, including filters on hidden columns. */
export { getGridActiveColumnFilters } from './filters.ts'
/** Active filter state and clear action for a hidden column. */
export type { GridHiddenFilter } from './filters.ts'
/** Lists active filters on hidden columns for custom controls. */
export { getGridHiddenFilters } from './filters.ts'
/** Gets a filter binding for an eligible column. */
export { getGridColumnFilter } from './filters.ts'
/** State and actions for an app-owned column sort control. */
export type { GridColumnSort } from './column-sort.ts'
/** Gets controls for a sortable column without rendering UI. */
export { getGridColumnSort } from './column-sort.ts'
/** Headless sort panel state and per-column controls. */
export type { GridSortControls, GridSortableColumn } from './column-sort.ts'
/** Lists sortable columns and groups for an app-owned sort panel. */
export { getGridSortControls } from './column-sort.ts'
/** Sort state for an active column that has no visible header. */
export type { GridHiddenSort } from './column-sort.ts'
/** Lists active sorts on hidden columns for a custom status message. */
export { getGridHiddenSorts } from './column-sort.ts'
/** State and actions for an expandable group or tree row. */
export type { GridRowExpansion } from './row-expansion.ts'
/** Reads expansion controls without rendering UI. */
export { getGridRowExpansion } from './row-expansion.ts'
/** Versioned snapshot of loaded open branches. */
export type { SavedGridExpansion } from './row-expansion.ts'
/** Captures open branches for app-owned persistence. */
export { captureGridExpansion } from './row-expansion.ts'
/** Resolves open branches for the current model without mutating it. */
export { resolveGridExpansion } from './row-expansion.ts'
/** Opens the loaded ancestors of a filtered grid row. */
export { expandGridRowAncestors } from './row-expansion.ts'
/** State and actions for bulk expansion. */
export type { GridExpansionControls } from './row-expansion.ts'
/** Gets the shared bulk expansion actions without rendering UI. */
export { getGridExpansionControls } from './row-expansion.ts'
/** Reasons and recovery actions for an empty grid. */
export type { GridEmptyState } from './empty-state.ts'
/** Reads empty grid state without rendering UI. */
export { getGridEmptyState } from './empty-state.ts'
/** State and actions for an app-owned page selection control. */
export type { GridPageSelection } from './page-selection.ts'
/** Reads selection state and updates only eligible IDs on the current page. */
export { getGridPageSelection } from './page-selection.ts'
/** State and actions for either kind of editable range filter. */
export type { GridRangeDraft } from './range-draft.ts'
/** Shares range draft validation and lifecycle with custom filter controls. */
export { useGridRangeDraft } from './range-draft.ts'
/** Options, retained data, and current status for a headless grid request. */
export type { GridRequestOptions, GridRequestResult } from './request.ts'
/** Runs replaceable grid requests without rendering UI. */
export { useGridRequest } from './request.ts'
/** Controlled query state, saved snapshot, and filter value validation. */
export type { GridQuery, SavedGridQuery, GridQueryValidation } from './query.ts'
/** Captures search, filter, sort, grouping, and pagination state for a saved view. */
export { captureGridQuery } from './query.ts'
/** Resolves a saved query against the current grid schema. */
export { resolveGridQuery } from './query.ts'
/** Versioned snapshot and restored state for a complete grid view. */
export type { GridView, SavedGridView } from './query.ts'
/** Captures query and column layout as one saved view. */
export { captureGridView } from './query.ts'
/** Resolves a saved query and layout for the app to apply together. */
export { resolveGridView } from './query.ts'
/** Options and generation progress for exporting loaded grid rows. */
export type {
  GridCsvOptions,
  GridCsvProgress,
  GridCsvStreamOptions,
} from './csv.ts'

/** Produces CSV from the requested loaded rows and accessor columns. */
export { exportGridCsv } from './csv.ts'
/** Streams UTF-8 CSV records from loaded rows and visible columns. */
export { streamGridCsv } from './csv.ts'
/** Localizable labels and formatters for built-in grid controls. */
export type { DataGridMessages } from './messages.ts'
/** English fallback labels and formatters. */
export { defaultGridMessages } from './messages.ts'
/** Identity, draft, status, and actions for a headless cell editor. */
export type {
  GridCellAddress,
  GridCellDraft,
  GridCellEdit,
  GridCellEditor,
} from './cell-editor.ts'

/** Starting-value override and equality options for headless cell editing. */
export type { GridCellEditStart, GridCellEditorOptions } from './cell-editor.ts'
/** Holds a cell draft independently of its virtual row. */
export { useGridCellEditor } from './cell-editor.ts'
/** Column preference types for app-owned storage. */
export type {
  GridColumnLayout,
  SavedGridColumnLayout,
} from './column-layout.ts'

/** Shared keyboard bindings for app-owned grid renderers. */
export { useGridKeyboard } from './keyboard.ts'
/** Reserved keyboard column ID for the row selection cell. */
export { selectionKeyboardColumn } from './keyboard.ts'
/** Reserved keyboard column ID for the row actions cell. */
export { actionsKeyboardColumn } from './keyboard.ts'
/** Keyboard column identity, including control columns. */
export type { GridKeyboardColumn } from './keyboard.ts'
/** Configuration for headless grid keyboard navigation. */
export type { GridKeyboardOptions } from './keyboard.ts'
/** Grid, row, cell, and focus boundary bindings for a custom renderer. */
export type { GridKeyboardBindings } from './keyboard.ts'

/** Captures the current column layout for persistence. */
export { captureGridColumnLayout } from './column-layout.ts'
/** Resolves saved preferences against the current column definitions. */
export { resolveGridColumnLayout } from './column-layout.ts'
/** Action availability for a column resize or reorder step. */
export type { GridColumnSteps } from './column-handle.ts'
/** Supplies discrete resize or reorder actions to custom column controls. */
export { getGridColumnSteps } from './column-handle.ts'
/** Binds caller-owned column handles to resizing or reordering. */
export { useGridColumnHandle } from './column-handle.ts'
/** Options including controlled state and callbacks. */
export type { DataGridOptions } from './model.ts'
/** Creates a DOM-free table for custom renderers. */
export { createGridTable } from './model.ts'
/** Default TanStack feature set. */
export { dataGridFeatures } from './model.ts'
/** Binds a table to React without rendering UI. */
export { useGridTable } from './model.ts'
/** Subscribes app-owned React UI to an existing table's state. */
export { useGridTableState } from './model.ts'

/** Table instance available to custom renderers. */
export type GridTable<T extends RowData> = ReturnType<typeof useGridTable<T>>

type Features = typeof dataGridFeatures
type GridRow<T extends RowData> = Row<Features, T>
type GridHeader<T extends RowData> = Header<Features, T, unknown>
type GridCell<T extends RowData> = Cell<Features, T, unknown>

/** App-owned source for appending rows. */
export interface DataGridLoadMore {
  /** Whether the source has another batch of rows. */
  hasMore: boolean
  /** Requests the next batch. Deduplicate concurrent calls in the app's request handler. */
  load: () => void
  /** Use the virtual body's edge trigger. Defaults to true. */
  auto?: boolean
}

/** State and action for a load-more control. */
export interface GridLoadMoreControls {
  /** Whether another batch is available. */
  hasMore: boolean
  /** Whether loading is unavailable or another request must finish first. */
  disabled: boolean
  /** Requests the next batch when available. */
  load: () => void
}

/** App-owned source for refreshing the loaded rows. */
export interface DataGridRefresh {
  /** Requests fresh rows. Keep loaded rows in data and deduplicate concurrent requests in the app. */
  refresh: () => void
  /** Whether a refresh is active. Defaults to the request's loading state. */
  refreshing?: boolean
  /** Vertical offset of the platform refresh indicator. Defaults to zero. */
  offset?: number
}

/** State and action for an app-owned grid refresh control. */
export interface GridRefreshControls {
  /** Whether the refresh is in progress. */
  refreshing: boolean
  /** Whether a refresh or another grid request is already in flight. */
  disabled: boolean
  /** Requests fresh rows when available. */
  refresh: () => void
}

/** Caller-owned request state. Existing rows can remain visible during refresh or failure. */
export type DataGridRequest =
  | { /** Loading is waiting for an app prerequisite. */ status: 'idle' }
  | { /** A request is in flight. */ status: 'loading' }
  | {
      /** The latest request failed. */
      status: 'error'
      /** User-facing description of the failure. */
      message: string
      /** Starts another request. */
      retry?: () => void
    }
  | { /** The latest request succeeded. */ status: 'ready' }

/** Imperative access to the grid's virtualized body. */
export interface DataGridHandle {
  /** Returns the last focused data cell if its row and column are still displayed. */
  getLastFocusedCell: () => GridCellAddress | undefined
  /** Reveals and focuses a displayed cell, including a pinned row. Returns false for unavailable cells or when keyboard navigation is disabled. */
  focusCell: (address: GridCellAddress) => boolean
  /** Requests that a row in the current virtual body be brought into view. Returns whether the request was accepted. */
  scrollToRow: (
    id: string,
    options?: Omit<Parameters<VirtualListHandle['scrollToIndex']>[0], 'index'>,
  ) => boolean
  /** Reveals a visible column in the horizontal viewport. Hidden or missing columns return false. */
  scrollToColumn: (
    id: string,
    options?: {
      /** Animate the horizontal scroll when the platform supports it. */
      animated?: boolean
    },
  ) => boolean
}

/** Headless bindings for a custom column filter control. */
export interface DataGridColumnFilter<T extends RowData> {
  /** TanStack column, including its faceting methods. */
  column: NonNullable<ReturnType<GridTable<T>['getColumn']>>
  /** Current filter value. */
  value: unknown
  /** Applies a filter value or a functional update and returns to the first page. Pass undefined to clear it. */
  setValue: (value: unknown) => void
}

/** Availability overrides for an app-owned pagination control. */
export interface GridPaginationOptions {
  /** Suppresses page changes, for example while a request is loading. */
  disabled?: boolean
  /** Supplies Next availability from a server cursor. */
  hasNextPage?: boolean
}

/** Page state and actions for an app-owned pagination control. */
export interface GridPagination {
  /** Current one-based page number. */
  page: number
  /** Current page size. */
  pageSize: number
  /** Total pages, or undefined when the total is unknown. */
  pageCount: number | undefined
  /** Whether all page changes are disabled, such as during a request. */
  disabled: boolean
  /** Whether the previous page is available. */
  canPrevious: boolean
  /** Whether the next page is available. */
  canNext: boolean
  /** Checks a one-based page destination. Requires a known total. */
  canGoToPage: (page: number) => boolean
  /** Requests the previous page when available. */
  previous: () => void
  /** Requests the next page when available. */
  next: () => void
  /** Requests a valid one-based page destination. */
  goToPage: (page: number) => void
  /** Changes the page size using TanStack's current-row positioning. */
  setPageSize: (size: number) => void
}

/** Scalar values supported by the facet picker and filter. */
export type GridFacetValue = string | number | boolean | null

/** One counted choice for a facet picker. */
export interface GridFacetOption {
  /** The value passed to the column filter. */
  value: GridFacetValue
  /** Number of matching rows before applying this column's own filter. */
  count: number
  /** Whether this value is currently selected. */
  selected: boolean
}

/** State and actions for a controlled facet picker. */
export interface GridColumnFacets {
  /** Counted choices, including selected values with no matches. */
  options: readonly GridFacetOption[]
  /** Finds choices by label without changing the counts or selected values. */
  search: (
    query: string,
    label?: (option: GridFacetOption) => string,
  ) => readonly GridFacetOption[]
  /** Updates this choice and returns to the first page. */
  setSelected: (value: GridFacetValue, selected: boolean) => void
  /** Updates multiple choices together while preserving selection outside the supplied values. */
  setSelectedMany: (
    values: readonly GridFacetValue[],
    selected: boolean,
  ) => void
}

/** State and actions for an app-owned column settings control. */
export interface GridColumnSettings {
  /** Whether the column is visible. */
  visible: boolean
  /** Whether the column participates in grouping. */
  grouped: boolean
  /** Logical pinned edge, or false for an unpinned column. */
  pinned: 'start' | 'end' | false
  /** Current resolved width in pixels. */
  width: number
  /** Sets a finite width in pixels, clamped to the current column limits, when resizing is permitted. */
  setWidth?: (width: number) => void
  /** Restores this column’s initial width when resizing is permitted and a reset would change its override. */
  resetWidth?: () => void
  /** Updates visibility when hiding is permitted. */
  setVisible?: (visible: boolean) => void
  /** Toggles grouping when grouping is permitted. */
  toggleGrouping?: () => void
  /** Sets logical pinning when pinning is permitted. */
  setPinned?: (position: 'start' | 'end' | false) => void
}

/** Pointer or keyboard sorting feedback. Indices and count refer to the current virtual body. */
export type GridRowDragEvent<T extends RowData> = Omit<
  SortableEvent<T>,
  'input'
> & {
  /** Stable ID of the row being moved. */
  id: string
  /** Input that started the move. */
  input: 'pointer' | 'keyboard'
}

/** App-owned restrictions for manual row ordering. */
export interface GridRowReorderPolicy<T extends RowData> {
  /** Disables moving this row. Other rows may move past it if canMove allows it. */
  isDisabled?: (row: GridRow<T>) => boolean
  /** Allows the proposed destination. Indices refer to the full data array. Must be pure. */
  canMove?: (row: GridRow<T>, from: number, to: number) => boolean
}

/** Available manual row moves in the client-owned data order. */
export interface GridRowSteps {
  /** Requests a move one position earlier when available. */
  earlier?: () => void
  /** Requests a move one position later when available. */
  later?: () => void
}

/** State and actions for an app-owned row pinning control. */
export interface GridRowPinning {
  /** Current pinned edge, or false when the row is in the scrolling body. */
  position: 'top' | 'bottom' | false
  /** Moves directly between edges or unpins the row with false. */
  setPosition: (position: 'top' | 'bottom' | false) => void
}

/** State and actions for an app-owned row selection control. */
export interface GridRowSelection {
  /** Whether the row is selected. */
  checked: boolean
  /** Whether the row is unselected but some descendants are selected. */
  indeterminate: boolean
  /** Whether the table prevents selection of this row. */
  disabled: boolean
  /** Requests a selection change when the row can be selected. */
  setChecked: (checked: boolean) => void
}

/** Controls whether a partial selection clear applies after other selection changes. */
export interface GridClearSelectionOptions {
  /** Skip the clear if selection changed after the binding was read. */
  ifUnchanged?: boolean
}

/** Selection summary and actions for app-owned bulk controls. */
export interface GridSelection<T extends RowData> {
  /** All selected IDs, including IDs outside the current data or page. */
  ids: readonly string[]
  /** Reads selected IDs in the displayed page and pinned regions, including virtualized rows. */
  getDisplayedIds: () => readonly string[]
  /** Reads the currently loaded selected rows when needed. */
  getLoadedRows: () => readonly GridRow<T>[]
  /** Reads selected IDs that are absent from the loaded dataset. */
  getUnloadedIds: () => readonly string[]
  /** Clears only the supplied IDs, including unloaded selections. */
  clearIds: (
    ids: readonly string[],
    options?: GridClearSelectionOptions,
  ) => void
  /** Clears selection in the current page and pinned regions, preserving the rest. */
  clearDisplayed: () => void
  /** Clears selection through the table's state callback. */
  clear: () => void
}

/** Selection information for an app-owned bulk action. */
export interface DataGridSelection<T extends RowData> {
  /** All selected IDs, including IDs outside the current data or page. */
  ids: readonly string[]
  /** Selected row IDs in the displayed page and pinned regions, including virtualized rows. */
  displayedIds: readonly string[]
  /** Selected rows available in the loaded dataset. */
  loadedRows: readonly GridRow<T>[]
  /** Selected IDs that are absent from the loaded dataset. */
  unloadedIds: readonly string[]
  /** Clears only the supplied IDs, including unloaded selections. */
  clearIds: (
    ids: readonly string[],
    options?: GridClearSelectionOptions,
  ) => void
  /** Clears selection in the current page and pinned regions, preserving the rest. */
  clearDisplayed: () => void
  /** Clears the current selection through TanStack's state callback. */
  clear: () => void
}

/** Styles for the default grid's aligned elements and scroll surfaces. */
export interface DataGridStyles<T extends RowData> {
  /** Horizontal scroll surface. */
  viewport?: One.CSSProperties
  /** Table surface inside the horizontal scroller. */
  table?: One.CSSProperties
  /** Header row group. */
  header?: One.CSSProperties
  /** Each group or leaf header cell, including selection and actions. */
  headerCell?: One.CSSProperties
  /** Vertical virtual list surface. */
  body?: One.CSSProperties
  /** Each body or pinned row. */
  row?: One.CSSProperties | ((row: GridRow<T>) => One.CSSProperties)
  /** Each body cell, including selection and actions. */
  cell?: One.CSSProperties
  /** Both pinned row groups. */
  pinnedRows?: One.CSSProperties
}

/** Accessible position of a row within its tree branch. */
export interface GridTreeRowPosition {
  /** One-based position among siblings. */
  index: number
  /** Number of siblings including this row. Use -1 when the total is unknown. */
  count: number
}

/** Configuration for the default One grid renderer. */
export interface DataGridProps<T extends RowData> {
  /** TanStack data, columns, state, callbacks and model options. */
  options: DataGridOptions<T>
  /** Ref for scrolling to a row or column by its stable ID. */
  gridRef?: Ref<DataGridHandle>
  /** Called when the virtual body reaches its end, for example to request more rows. */
  onEndReached?: () => void
  /** Adds a load-more control and optionally loads as the virtual body reaches its end. */
  loadMore?: DataGridLoadMore
  /** Replaces the load-more control with access to its state and action. */
  renderLoadMore?: (
    controls: GridLoadMoreControls,
    defaults: ReactNode,
  ) => ReactNode
  /** Adds a refresh button and connects pull-to-refresh on hosts that support it. */
  refresh?: DataGridRefresh
  /** Replaces the refresh button with access to the shared state and action. */
  renderRefresh?: (
    controls: GridRefreshControls,
    defaults: ReactNode,
  ) => ReactNode
  /** Enables grid semantics and keyboard movement between data cells. */
  keyboardNavigation?: boolean
  /** Keeps keyboard focus in the nearest displayed row when the focused row disappears. */
  focusNearestRow?: boolean
  /** Chooses a displayed replacement row before the grid tries its built-in focus recovery. */
  recoverFocusedRow?: (rowId: string, table: GridTable<T>) => string | undefined
  /** Uses treegrid semantics, indents nested rows, and enables keyboard disclosure. */
  treeGrid?: boolean
  /** Supplies sibling metadata from app data. Return undefined to use the client tree's positions. */
  getTreeRowPosition?: (row: GridRow<T>) => GridTreeRowPosition | undefined
  /** Reading direction for column layout, pinning and horizontal navigation. */
  direction?: 'ltr' | 'rtl'
  /** Overrides English strings and formatters in the default renderer. */
  messages?: Partial<DataGridMessages>
  /** Fallback accessible name of the table, grid, or treegrid. */
  label: string
  /** ID on the semantic table, grid, or treegrid element. */
  id?: string
  /** IDs of visible elements that supply the accessible name. */
  'aria-labelledby'?: string
  /** IDs of elements that describe the grid or its keyboard controls. */
  'aria-describedby'?: string
  /** Bounded viewport height in pixels. */
  height?: number
  /** Estimated height of one virtual row in pixels. */
  estimatedRowHeight?: number
  /** Fixed body row height in pixels, including when different columns enter the viewport. */
  rowHeight?: number
  /** Measures all loaded body rows for scroll geometry based on their actual heights. */
  rowMeasurement?: 'exact'
  /** Number of extra body rows mounted beyond the visible range. */
  rowOverscan?: number
  /** Virtualize scrolling body columns, keeping this many extra columns beyond the viewport. */
  columnOverscan?: number
  /** One's visible range callback, using indices in the unpinned body of the current page. */
  onBodyRangeChange?: VirtualListProps<GridRow<T>>['onRange']
  /** Root styles. */
  style?: One.CSSProperties
  /** Root class for styling the default markup. */
  className?: string
  /** Styles for aligned elements of the default renderer. */
  styles?: DataGridStyles<T>
  /** Show row and page selection controls. */
  selection?: boolean
  /** Show free-text search. */
  search?: boolean
  /** Delays applying search draft text. Enter applies it immediately. Defaults to zero. */
  searchDebounceMs?: number
  /** Change this value to discard a pending search draft when replacing the applied query. */
  searchResetKey?: string | number
  /** Reports whether the shared search draft differs from the applied search. */
  onSearchPendingChange?: (pending: boolean) => void
  /** Enables Slash to focus search and Escape to return. Custom search controls receive a callback for returning focus. */
  searchShortcut?: boolean | ((returnToGrid: () => boolean) => boolean)
  /** Replaces or wraps the search input. Use the draft to share debouncing and Clear filters. */
  renderSearch?: (
    filters: GridFilters,
    defaults: ReactNode,
    draft: GridSearchDraft,
  ) => ReactNode
  /** Replaces the action that clears search while keeping the applied column filters. */
  renderClearSearch?: (clear: () => void, defaults: ReactNode) => ReactNode
  /** Replaces or wraps the shared clear action in the toolbar and filtered empty state. */
  renderClearFilters?: (clear: () => void, defaults: ReactNode) => ReactNode
  /** Show filter inputs in eligible leaf headers. */
  columnFilters?: boolean
  /** Change this value to discard drafts managed by useGridRangeDraft when replacing a query. */
  columnFilterResetKey?: string | number
  /** Reports whether any range managed by useGridRangeDraft has unapplied text. */
  onColumnFilterPendingChange?: (pending: boolean) => void
  /** Shows controls for clearing individual applied column filters. */
  activeColumnFilters?: boolean
  /** Replaces the summary of applied column filters and their individual clear actions. */
  renderActiveColumnFilters?: (
    filters: readonly GridActiveColumnFilter[],
    defaults: ReactNode,
  ) => ReactNode
  /** Replaces the hidden-filter notice and individual clear actions. Return null to hide them. */
  renderHiddenFilters?: (
    filters: readonly GridHiddenFilter[],
    defaults: ReactNode,
  ) => ReactNode
  /** Supplies server-provided facet counts by column ID for the default picker. */
  facetCounts?: ReadonlyMap<string, ReadonlyMap<GridFacetValue, number>>
  /** Replace a leaf column's filter input while keeping its other header controls. */
  renderColumnFilter?: (
    filter: DataGridColumnFilter<T>,
    defaults: ReactNode,
  ) => ReactNode
  /** Show column visibility, order, pinning and grouping controls. */
  columnSettings?: boolean
  /** Shows Expand all and Collapse all controls in the toolbar. */
  expansionControls?: boolean
  /** Replaces or wraps the bulk expansion toolbar controls. */
  renderExpansionControls?: (
    controls: GridExpansionControls,
    defaults: ReactNode,
  ) => ReactNode
  /** Replaces or wraps the column settings panel and enables it in the toolbar. */
  renderColumnSettings?: (table: GridTable<T>, defaults: ReactNode) => ReactNode
  /** Show a sort panel with explicit direction and removal buttons for touch and assistive input. */
  sortControls?: boolean
  /** Replaces or wraps the sort panel and enables it in the toolbar. */
  renderSortControls?: (table: GridTable<T>, defaults: ReactNode) => ReactNode
  /** Replaces the notice about active sorts on hidden columns. Return null to hide it. */
  renderHiddenSorts?: (
    sorts: readonly GridHiddenSort[],
    defaults: ReactNode,
  ) => ReactNode
  /** Show pagination controls. Set an initial page size or pass controlled pagination. */
  pagination?: boolean
  /** Number of result rows before the loaded page for accessible row indices. Useful for variable-size cursor pages. */
  rowIndexOffset?: number
  /** Replaces or wraps pagination using the shared page state, limits, and actions. */
  renderPagination?: (paging: GridPagination, defaults: ReactNode) => ReactNode
  /** Returns to the first virtual row after a sort or filter change. Defaults to true. */
  resetScrollOnQueryChange?: boolean
  /** Page-size choices used by the default footer. */
  pageSizeOptions?: readonly number[]
  /** Show first, last, and direct page controls when the page count is known. */
  pageNavigation?: boolean
  /** Enable resize handles. */
  resizeColumns?: boolean
  /** Enable horizontal reorder handles. */
  reorderColumns?: boolean
  /** Show controls for pinning rows above or below the virtualized body. */
  pinRows?: boolean
  /** Replaces the row pinning controls and enables their action column. */
  renderRowPinning?: (
    row: GridRow<T>,
    pinning: GridRowPinning,
    defaults: ReactNode,
  ) => ReactNode
  /** Activate a row through its own focusable control. */
  onRowActivate?: (row: GridRow<T>) => void
  /** Shows manual row move controls and requests a new data order. */
  onRowReorder?: (data: T[], move: SortableReorder) => void
  /** Restricts the drag, keyboard, and button paths for manual row ordering. */
  rowReorderPolicy?: GridRowReorderPolicy<T>
  /** Enables drag handles for fixed-height rows when onRowReorder is supplied. */
  dragRows?: boolean
  /** Renders an app-owned drag handle with the shared gesture and keyboard bindings. */
  renderRowDragHandle?: (
    row: GridRow<T>,
    bindings: SortableHandleProps,
    defaults: ReactNode,
  ) => ReactNode
  /** Reports pickup, destination changes, drop, and cancellation for row drag handles. */
  onRowDragEvent?: (event: GridRowDragEvent<T>) => void
  /** Replaces the default live announcement for a row drag. */
  renderRowDragStatus?: (
    event: GridRowDragEvent<T> | null,
    defaults: ReactNode,
  ) => ReactNode
  /** Replace or extend the trailing row actions while retaining the action column layout. */
  renderRowActions?: (
    row: GridRow<T>,
    table: GridTable<T>,
    defaults: ReactNode,
  ) => ReactNode
  /** Width in pixels for the row actions column. */
  rowActionsWidth?: number
  /** Replaces the selection count and Clear button, for example for an all-matching server selection. */
  renderSelectionSummary?: (
    selection: GridSelection<T>,
    defaults: ReactNode,
  ) => ReactNode
  /** Render application actions beside the selection count and clear button. */
  renderSelectionActions?: (
    selection: DataGridSelection<T>,
    table: GridTable<T>,
  ) => ReactNode
  /** Accessible name for row controls. */
  getRowLabel?: (row: GridRow<T>) => string
  /** Override header content and actions within the aligned header cell. */
  renderHeader?: (
    header: GridHeader<T>,
    table: GridTable<T>,
    defaults: ReactNode,
  ) => ReactNode
  /** Override cell content within the aligned body cell. */
  renderCell?: (cell: GridCell<T>, defaults: ReactNode) => ReactNode
  /** Opens an app-owned editor with F2. Return true to consume the shortcut. */
  onEditCell?: (cell: GridCell<T>) => boolean
  /** Handles the copy shortcut on a focused data cell. Return true when the app handles copying. */
  onCopyCell?: (cell: GridCell<T>) => boolean
  /** Receives plain text from a paste event on a focused data cell. Return true to consume it. */
  onPasteText?: (cell: GridCell<T>, text: string) => boolean
  /** Handles the paste shortcut on a focused data cell. Return true when the app handles pasting. */
  onPasteCell?: (cell: GridCell<T>, source: HTMLDivElement) => boolean
  /** Replaces the disclosure button in an expandable group's or tree row's cell. */
  renderRowExpansion?: (
    row: GridRow<T>,
    expansion: GridRowExpansion,
    defaults: ReactNode,
  ) => ReactNode
  /** Replace row content while retaining row layout and semantics. */
  renderRow?: (row: GridRow<T>, defaults: ReactNode) => ReactNode
  /** Replace the page selection control. */
  renderPageSelection?: (table: GridTable<T>, defaults: ReactNode) => ReactNode
  /** Replace the row selection control. */
  renderRowSelection?: (row: GridRow<T>, defaults: ReactNode) => ReactNode
  /** Replace or wrap the toolbar including selection actions. */
  renderToolbar?: (table: GridTable<T>, defaults: ReactNode) => ReactNode
  /** Replace or wrap pagination controls. */
  renderFooter?: (table: GridTable<T>, defaults: ReactNode) => ReactNode
  /** Replace all default presentation and use the same headless model. */
  renderGrid?: (table: GridTable<T>, defaults: ReactNode) => ReactNode
  /** Content shown when the current model has no rows. */
  empty?: ReactNode
  /** Replaces the empty body with access to its reason and recovery actions. */
  renderEmpty?: (state: GridEmptyState, defaults: ReactNode) => ReactNode
  /** Current request state for a remote dataset. */
  request?: DataGridRequest
  /** Replaces the loading or error announcement. */
  renderRequest?: (request: DataGridRequest, defaults: ReactNode) => ReactNode
  /** Overrides Next availability for cursor pagination with an unknown total. */
  hasNextPage?: boolean
}

const line: One.CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'stretch',
}

const cellStyle: One.CSSProperties = {
  borderBottom: '1px solid light-dark(#ddd, #454545)',
  overflow: 'hidden',
  padding: 6,
}

const visuallyHiddenStyle: One.CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clipPath: 'inset(50%)',
}

const actionWidth = 96
const pinnedStyle: One.CSSProperties = { position: 'relative', zIndex: 1 }
const pinnedBackground = 'light-dark(#fff, #202020)'

/** Renders a TanStack table through One's shared virtual list. */
export function DataGrid<T extends RowData>({
  options,
  gridRef,
  onEndReached,
  loadMore,
  renderLoadMore,
  refresh,
  renderRefresh,
  keyboardNavigation: enableKeyboardNavigation = false,
  focusNearestRow,
  recoverFocusedRow,
  treeGrid = false,
  getTreeRowPosition,
  direction = 'ltr',
  messages,
  label,
  id,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  height = 360,
  estimatedRowHeight,
  rowHeight,
  rowMeasurement,
  rowOverscan,
  columnOverscan,
  onBodyRangeChange,
  style,
  className,
  styles,
  selection,
  search,
  searchShortcut,
  searchDebounceMs,
  searchResetKey,
  onSearchPendingChange,
  renderSearch,
  renderClearSearch,
  renderClearFilters,
  columnFilters,
  columnFilterResetKey,
  onColumnFilterPendingChange,
  facetCounts,
  renderColumnFilter,
  columnSettings,
  expansionControls,
  renderExpansionControls,
  renderColumnSettings,
  sortControls,
  activeColumnFilters,
  renderActiveColumnFilters,
  renderHiddenFilters,
  renderSortControls,
  renderHiddenSorts,
  pagination,
  rowIndexOffset,
  renderPagination,
  resetScrollOnQueryChange = true,
  pageSizeOptions,
  pageNavigation,
  resizeColumns,
  reorderColumns,
  pinRows,
  renderRowPinning,
  onRowActivate,
  onRowReorder,
  rowReorderPolicy,
  dragRows,
  renderRowDragHandle,
  onRowDragEvent,
  renderRowDragStatus,
  renderRowActions,
  rowActionsWidth: configuredActionsWidth,
  renderSelectionActions,
  renderSelectionSummary,
  getRowLabel = (row) => String(row.groupingValue ?? row.id),
  renderHeader,
  renderCell,
  onCopyCell,
  onEditCell,
  onPasteCell,
  onPasteText,
  renderRowExpansion,
  renderRow,
  renderPageSelection,
  renderRowSelection,
  renderToolbar,
  renderFooter,
  renderGrid,
  empty,
  renderEmpty,
  request,
  renderRequest,
  hasNextPage,
}: DataGridProps<T>) {
  const keyboardNavigation = treeGrid || enableKeyboardNavigation
  const labels = useMemo(
    () =>
      messages
        ? {
            ...defaultGridMessages,
            ...Object.fromEntries(
              Object.entries(messages).filter(
                ([, value]) => value !== undefined,
              ),
            ),
          }
        : defaultGridMessages,
    [messages],
  )

  const showFilters = columnFilters || Boolean(renderColumnFilter)
  const columnDefaults = useMemo<DataGridOptions<T>['defaultColumn']>(
    () =>
      showFilters
        ? { filterFn: 'includesString', ...options.defaultColumn }
        : options.defaultColumn,
    [showFilters, options.defaultColumn],
  )

  const showPagination = pagination || Boolean(renderPagination)
  const table = useGridTable({
    keepPinnedRows: false,
    ...options,
    defaultColumn: columnDefaults,
    initialState: {
      ...options.initialState,
      pagination: options.initialState?.pagination ?? {
        pageIndex: 0,
        pageSize: showPagination ? 25 : Number.MAX_SAFE_INTEGER,
      },
    },
  })

  const groups = gridHeaderRows(table)
  const rows = table.getRowModel().rows
  const topRows = table.getTopRows()
  const centerRows = table.getCenterRows()
  const listRef = useRef<VirtualListHandle>(null)
  const bottomRows = table.getBottomRows()
  const displayedCount = topRows.length + centerRows.length + bottomRows.length
  const treeRoots =
    treeGrid && !options.manualPagination
      ? table.getPreExpandedRowModel().rows
      : undefined

  const siblingPositions = useMemo(() => {
    if (!treeRoots) {
      return
    }

    const positions = new Map<string, GridTreeRowPosition>()

    function addSiblings(siblings: typeof rows) {
      for (const [index, row] of siblings.entries()) {
        positions.set(row.id, { index: index + 1, count: siblings.length })
        addSiblings(row.subRows)
      }
    }

    addSiblings(treeRoots)
    return positions
  }, [treeRoots])

  const dragRowHeight =
    (dragRows || renderRowDragHandle) &&
    onRowReorder &&
    rowMeasurement !== 'exact' &&
    rowHeight !== undefined &&
    Number.isFinite(rowHeight) &&
    rowHeight > 0
      ? rowHeight
      : undefined

  const showPinning = pinRows || Boolean(renderRowPinning)
  const showActions = Boolean(
    onRowActivate || showPinning || onRowReorder || renderRowActions,
  )

  const rowActionsWidth =
    configuredActionsWidth ??
    (showPinning ? 156 : actionWidth) +
      (onRowReorder ? 100 : 0) +
      (dragRowHeight === undefined ? 0 : 60)

  const state = table.store.get()
  const primarySort = state.sorting[0]
  const sortedHeader = primarySort
    ? groups
        .flatMap(({ headers }) => headers)
        .find(
          ({ header }) =>
            !header.isPlaceholder && header.column.id === primarySort.id,
        )?.header
    : undefined

  const { pageIndex, pageSize } = state.pagination
  const previousView = useRef(state)
  const pendingScrollReset = useRef<'page' | 'query' | undefined>(undefined)
  const activeRequest = request?.status

  useLayoutEffect(() => {
    const previous = previousView.current

    if (gridResultViewChanged(previous, state, false)) {
      pendingScrollReset.current = 'page'
    } else if (
      pendingScrollReset.current !== 'page' &&
      gridResultViewChanged(previous, state, resetScrollOnQueryChange)
    ) {
      pendingScrollReset.current = 'query'
    }

    if (!resetScrollOnQueryChange && pendingScrollReset.current === 'query') {
      pendingScrollReset.current = undefined
    }

    previousView.current = state
    if (
      !pendingScrollReset.current ||
      !listRef.current ||
      !centerRows.length ||
      (activeRequest !== undefined && activeRequest !== 'ready')
    ) {
      return
    }

    if (pendingScrollReset.current === 'page') {
      pendingScrollReset.current = undefined
      listRef.current.scrollToIndex({ index: 0, animated: false })
      return
    }

    // Let the virtual list apply its automatic anchoring for these rows first.
    const frame = requestAnimationFrame(() => {
      pendingScrollReset.current = undefined
      listRef.current?.scrollTo({ y: 0, animated: false })
    })

    return () => cancelAnimationFrame(frame)
  }, [state, resetScrollOnQueryChange, activeRequest, centerRows.length])

  const startColumns = table.getStartVisibleLeafColumns()
  const centerColumns = table.getCenterVisibleLeafColumns()
  const endColumns = table.getEndVisibleLeafColumns()
  const leaves = useMemo(
    () => [...startColumns, ...centerColumns, ...endColumns],
    [startColumns, centerColumns, endColumns],
  )

  const bodyCellRole = keyboardNavigation ? 'gridcell' : 'cell'
  const offset = useValue(0)
  const overflow = useValue(0)
  const pinMotion = useMemo(() => {
    const left = Values.clamp(offset, 0, overflow)

    return {
      left: { translateX: left },
      right: { translateX: Values.subtract(left, overflow) },
    }
  }, [offset, overflow])

  const [viewportWidth, setViewportWidth] = useState(0)
  const startGutter = selection ? actionWidth : 0
  const endGutter = showActions ? rowActionsWidth : 0
  const width = leaves.reduce(
    (total, col) => total + col.getSize(),
    startGutter + endGutter,
  )

  const horizontalRef = useRef<ComponentRef<typeof Scroll>>(null)
  const positionedDirection = useRef<'ltr' | 'rtl' | null>(null)
  const horizontalOverflow = viewportWidth
    ? Math.max(0, width - viewportWidth)
    : 0

  useLayoutEffect(() => {
    overflow.set(horizontalOverflow)
    if (
      !horizontalRef.current ||
      !viewportWidth ||
      positionedDirection.current === direction
    ) {
      return
    }

    positionedDirection.current = direction

    const x = direction === 'rtl' ? horizontalOverflow : 0

    horizontalRef.current.scrollTo({ x, y: 0, animated: false })
    offset.set(x)
  }, [direction, horizontalOverflow, offset, overflow, viewportWidth])

  const [retainedColumn, retainColumn] = useState<string>()
  const { tracks: bodyTracks, updateOffset: updateBodyColumns } =
    useBodyColumns({
      columns: centerColumns,
      sizing: state.columnSizing,
      viewport: viewportWidth,
      width,
      centerStart: startColumns.reduce(
        (total, column) => total + column.getSize(),
        startGutter,
      ),
      offset,
      direction,
      overscan: columnOverscan,
      retained: retainedColumn,
    })

  const scrollToColumn = useCallback<DataGridHandle['scrollToColumn']>(
    (id, scrollOptions) => {
      if (!horizontalRef.current) {
        return false
      }

      const current = offset.get()
      const x = columnRevealOffset({
        columns: leaves,
        id,
        direction,
        viewport: viewportWidth,
        offset: current,
        startGutter,
        endGutter,
      })

      if (x === undefined) {
        return false
      }

      if (x !== current) {
        const animated = scrollOptions?.animated ?? false

        horizontalRef.current.scrollTo({ x, y: 0, animated })
        if (!animated) {
          updateBodyColumns(x)
        }
      }

      return true
    },
    [
      leaves,
      direction,
      viewportWidth,
      offset,
      startGutter,
      endGutter,
      updateBodyColumns,
    ],
  )

  const keyboardColumns: GridKeyboardColumn[] = keyboardNavigation
    ? [
        ...(selection ? ([selectionKeyboardColumn] as const) : []),
        ...leaves.map(({ id }) => id),
        ...(showActions ? ([actionsKeyboardColumn] as const) : []),
      ]
    : []

  function revealKeyboardColumn(column: GridKeyboardColumn) {
    if (typeof column === 'string') {
      scrollToColumn(column)
    } else if (horizontalRef.current) {
      const start = column === selectionKeyboardColumn
      const x = start === (direction === 'ltr') ? 0 : horizontalOverflow

      horizontalRef.current.scrollTo({ x, y: 0, animated: false })
      updateBodyColumns(x)
    }
  }

  function recoverFocusRow(rowId: string) {
    const displayed = new Set(
      [...topRows, ...centerRows, ...bottomRows].map((row) => row.id),
    )

    const replacement = recoverFocusedRow?.(rowId, table)

    if (replacement !== undefined && displayed.has(replacement)) {
      return replacement
    }

    if (!treeGrid) {
      return
    }

    let parent = table.getPreExpandedRowModel().rowsById[rowId]?.getParentRow()

    while (parent && !displayed.has(parent.id)) {
      parent = parent.getParentRow()
    }

    return parent?.id
  }

  function getFocusedDataCell(rowId: string, columnId: string) {
    const row =
      table.getRowModel().rowsById[rowId] ??
      table.getCoreRowModel().rowsById[rowId]

    return row?.getAllCellsByColumnId()[columnId]
  }

  const pageSelection = selection ? getGridPageSelection(table) : undefined
  const canSearch = canSetGridSearch(table)
  const searchInput = useRef<HTMLInputElement>(null)
  const returnFromSearch = useRef<(() => boolean) | undefined>(undefined)

  function focusDefaultSearch(returnToGrid: () => boolean) {
    const input = searchInput.current

    input?.focus()
    if (input && input.ownerDocument.activeElement === input) {
      returnFromSearch.current = returnToGrid
      return true
    }

    return false
  }

  const keyboard = useGridKeyboard({
    enabled: keyboardNavigation,
    direction,
    topRows,
    rows: centerRows,
    bottomRows,
    columns: keyboardColumns,
    listRef,
    revealColumn: revealKeyboardColumn,
    retainColumn: bodyTracks ? retainColumn : undefined,
    recoverRow: treeGrid || recoverFocusedRow ? recoverFocusRow : undefined,
    focusNearestRow,
    focusSearch: canSearch
      ? typeof searchShortcut === 'function'
        ? searchShortcut
        : searchShortcut && (search || renderSearch)
          ? focusDefaultSearch
          : undefined
      : undefined,
    editCell: onEditCell
      ? (rowId, columnId) => {
          const cell = getFocusedDataCell(rowId, columnId)

          return Boolean(cell && onEditCell(cell))
        }
      : undefined,
    copyCell: onCopyCell
      ? (rowId, columnId) => {
          const cell = getFocusedDataCell(rowId, columnId)

          return Boolean(cell && onCopyCell(cell))
        }
      : undefined,
    pasteCell: onPasteCell
      ? (rowId, columnId, source) => {
          const cell = getFocusedDataCell(rowId, columnId)

          return Boolean(cell && onPasteCell(cell, source))
        }
      : undefined,
    pasteText: onPasteText
      ? (rowId, columnId, text) => {
          const cell = getFocusedDataCell(rowId, columnId)

          return Boolean(cell && onPasteText(cell, text))
        }
      : undefined,
    selectPage:
      pageSelection && !pageSelection.disabled
        ? () => pageSelection.setChecked(true)
        : undefined,
  })

  useImperativeHandle(
    gridRef,
    () => ({
      getLastFocusedCell: keyboard.getLastFocusedCell,
      focusCell: ({ rowId, columnId }) => keyboard.focus(rowId, columnId),
      scrollToRow(id, scrollOptions) {
        const index = centerRows.findIndex((row) => row.id === id)

        if (index < 0 || !listRef.current) {
          return false
        }

        listRef.current.scrollToIndex({ ...scrollOptions, index })
        return true
      },
      scrollToColumn,
    }),
    [centerRows, keyboard.focus, keyboard.getLastFocusedCell, scrollToColumn],
  )

  function pinnedMotion(side: false | 'start' | 'end') {
    if (!side) {
      return undefined
    }

    return side === (direction === 'rtl' ? 'end' : 'start')
      ? pinMotion.left
      : pinMotion.right
  }

  function validRowIndexOffset(offset: number | undefined): offset is number {
    return (
      offset !== undefined &&
      Number.isSafeInteger(offset) &&
      offset >= 0 &&
      Number.isSafeInteger(offset + groups.length + displayedCount)
    )
  }

  const rootOffset = pageIndex * pageSize
  const branchPageRoots =
    !options.manualPagination && table.options.paginateExpandedRows === false
      ? table.getPrePaginatedRowModel().rows
      : undefined

  // The root model may retain its identity when only expansion changes.
  const expanded = table.store.get().expanded
  const getIsRowExpanded = table.options.getIsRowExpanded
  const expandedPageRange = useMemo(
    () =>
      branchPageRoots && getExpandedGridPageRange(branchPageRoots, rootOffset),
    [branchPageRoots, expanded, getIsRowExpanded, rootOffset],
  )

  const nominalPageOffset = expandedPageRange?.offset ?? rootOffset
  const pageOffset = validRowIndexOffset(rowIndexOffset)
    ? rowIndexOffset
    : validRowIndexOffset(nominalPageOffset)
      ? nominalPageOffset
      : 0

  const count = options.manualPagination
    ? options.rowCount
    : (expandedPageRange?.count ?? table.getRowCount())

  const selected = selection ? getGridSelection(table) : undefined
  const displayedSelectedIds = selected?.getDisplayedIds() ?? []
  const selectedOutsideView =
    (selected?.ids.length ?? 0) - displayedSelectedIds.length

  const showSearch = search || Boolean(renderSearch)
  const filters =
    showSearch || showFilters || renderClearSearch || renderClearFilters
      ? getGridFilters(table)
      : undefined

  const searchDraft = useGridSearchDraft(
    String(filters?.search ?? ''),
    (text) => filters?.setSearch(text),
    searchDebounceMs,
    searchResetKey,
  )

  const composingSearch = useRef(false)
  const { cancel: cancelSearchDraft } = searchDraft
  const searchPending = canSearch && searchDraft.pending

  useLayoutEffect(() => {
    if (!canSearch) {
      composingSearch.current = false
      returnFromSearch.current = undefined
      cancelSearchDraft()
    }
  }, [canSearch, cancelSearchDraft])

  useLayoutEffect(() => {
    onSearchPendingChange?.(searchPending)
  }, [onSearchPendingChange, searchPending])

  const refreshControl = refresh ? getGridRefresh(refresh, request) : undefined
  const refreshButton = refreshControl && (
    <button
      type="button"
      disabled={refreshControl.disabled}
      onClick={refreshControl.refresh}
    >
      {refreshControl.refreshing ? labels.refreshing : labels.refresh}
    </button>
  )

  const [filterResetRevision, setFilterResetRevision] = useState(0)
  const pendingColumnFilters = useRef(new Set<string>())
  const [columnFilterPending, setColumnFilterPending] = useState(false)
  const setPendingColumnFilter = useCallback((id: string, pending: boolean) => {
    if (pending) {
      pendingColumnFilters.current.add(id)
    } else {
      pendingColumnFilters.current.delete(id)
    }

    setColumnFilterPending(pendingColumnFilters.current.size > 0)
  }, [])

  const columnFilterDrafts = useMemo(
    () => ({
      resetKey: { columnFilterResetKey, filterResetRevision },
      setPending: setPendingColumnFilter,
    }),
    [columnFilterResetKey, filterResetRevision, setPendingColumnFilter],
  )

  useLayoutEffect(() => {
    onColumnFilterPendingChange?.(columnFilterPending)
  }, [onColumnFilterPendingChange, columnFilterPending])

  function renderFilterReset(
    clear: () => void,
    render: DataGridProps<T>['renderClearFilters'],
    label = labels.clearFilters,
  ) {
    function reset() {
      searchDraft.cancel()
      clear()
    }

    return renderControl(
      render,
      reset,
      <button type="button" onClick={reset}>
        {label}
      </button>,
    )
  }

  function renderAllFilterReset(clear?: () => void) {
    return renderFilterReset(() => {
      setFilterResetRevision((revision) => revision + 1)
      clear?.()
    }, renderClearFilters)
  }

  const expansionControlsState =
    expansionControls || renderExpansionControls
      ? getGridExpansionControls(table)
      : undefined

  const toolbar = (
    <>
      {showSearch &&
        filters &&
        renderControl<GridFilters>(
          renderSearch &&
            ((state, defaults) => renderSearch(state, defaults, searchDraft)),
          filters,
          <input
            ref={searchInput}
            aria-label={labels.search}
            disabled={!canSearch}
            value={searchDraft.text}
            onChange={(event) =>
              searchDraft.setText(
                event.currentTarget.value,
                composingSearch.current,
              )
            }
            onCompositionStart={(event) => {
              composingSearch.current = true
              searchDraft.setText(event.currentTarget.value, true)
            }}
            onCompositionEnd={(event) => {
              composingSearch.current = false
              searchDraft.setText(event.currentTarget.value)
            }}
            onBlur={() => {
              returnFromSearch.current = undefined
            }}
            onKeyDown={(event) => {
              if (
                event.key === 'Enter' &&
                searchDraft.pending &&
                !event.defaultPrevented &&
                !event.nativeEvent.isComposing &&
                !composingSearch.current
              ) {
                event.preventDefault()
                searchDraft.flush()
                return
              }

              if (
                event.key === 'Escape' &&
                !event.defaultPrevented &&
                !event.nativeEvent.isComposing &&
                returnFromSearch.current?.()
              ) {
                event.preventDefault()
              }
            }}
          />,
        )}
      {(showSearch || renderClearSearch) &&
        filters?.hasColumnFilters &&
        (filters.hasSearch || searchPending) &&
        renderFilterReset(
          () => {
            filters.clearSearch()
            searchInput.current?.focus()
          },
          renderClearSearch,
          labels.clearSearch,
        )}
      {filters &&
        (filters.active || searchPending || columnFilterPending) &&
        (displayedCount > 0 || !filters.active) &&
        renderAllFilterReset(filters.active ? filters.clear : undefined)}
      {refreshControl && renderRefresh
        ? renderRefresh(refreshControl, refreshButton)
        : refreshButton}
      {(sortControls || renderSortControls) &&
        renderControl(
          renderSortControls,
          table,
          <SortSettings table={table} />,
        )}
      {(columnSettings || renderColumnSettings) &&
        renderControl(
          renderColumnSettings,
          table,
          <ColumnSettings
            table={table}
            direction={direction}
            resize={resizeColumns}
            reorder={reorderColumns}
          />,
        )}
      {expansionControlsState &&
        renderControl(
          renderExpansionControls,
          expansionControlsState,
          <>
            <button
              type="button"
              disabled={!expansionControlsState.canExpand}
              onClick={expansionControlsState.expandAll}
            >
              {labels.expandAll}
            </button>
            <button
              type="button"
              disabled={!expansionControlsState.canCollapse}
              onClick={expansionControlsState.collapseAll}
            >
              {labels.collapseAll}
            </button>
          </>,
        )}
      {selected && (
        <div>
          {renderControl(
            renderSelectionSummary,
            selected,
            <>
              <span role="status">
                <span data-testid="data-grid-selection-count">
                  {labels.selected(selected.ids.length)}
                </span>
                {selectedOutsideView > 0 && (
                  <>
                    {', '}
                    <span>
                      {labels.selectedOutsideView(selectedOutsideView)}
                    </span>
                  </>
                )}
              </span>{' '}
              <button
                type="button"
                disabled={!selected.ids.length}
                onClick={selected.clear}
              >
                {labels.clearSelection}
              </button>
              {selectedOutsideView > 0 && (
                <>
                  {' '}
                  <button
                    type="button"
                    aria-disabled={displayedSelectedIds.length === 0}
                    onClick={
                      displayedSelectedIds.length
                        ? selected.clearDisplayed
                        : undefined
                    }
                  >
                    {labels.clearDisplayedSelection}
                  </button>
                </>
              )}
            </>,
          )}
          {renderSelectionActions?.(
            {
              ids: selected.ids,
              displayedIds: displayedSelectedIds,
              loadedRows: selected.getLoadedRows(),
              unloadedIds: selected.getUnloadedIds(),
              clear: selected.clear,
              clearIds: selected.clearIds,
              clearDisplayed: selected.clearDisplayed,
            },
            table,
          )}
        </div>
      )}
    </>
  )

  const hiddenSortNoticeId = useId()
  const hiddenSorts = getGridHiddenSorts(table)
  let hiddenSortNotice: ReactNode

  if (hiddenSorts.length) {
    const defaults = labels.hiddenSorts(
      hiddenSorts.map(
        ({ label, direction, priority }) =>
          label +
          labels.sorted(direction) +
          (state.sorting.length > 1 ? labels.sortPriority(priority) : ''),
      ),
    )

    hiddenSortNotice = renderHiddenSorts
      ? renderHiddenSorts(hiddenSorts, defaults)
      : defaults
  }

  const hasHiddenSortNotice =
    hiddenSortNotice != null && hiddenSortNotice !== false

  function clearFilterWithFocus(button: Element, clear: () => void) {
    const gridRef = keyboard.grid.ref

    if (
      button.ownerDocument.activeElement === button &&
      gridRef &&
      typeof gridRef === 'object'
    ) {
      gridRef.current?.focus()
    }

    clear()
  }

  const activeFilters =
    activeColumnFilters || renderActiveColumnFilters
      ? getGridActiveColumnFilters(table)
      : []

  const activeFilterControls = activeFilters.length
    ? renderControl(
        renderActiveColumnFilters,
        activeFilters,
        <div role="group" aria-label={labels.activeColumnFilters}>
          {activeFilters.map((filter) => (
            <ActiveColumnFilter
              key={filter.columnId}
              filter={filter}
              table={table}
              onClear={clearFilterWithFocus}
            />
          ))}
        </div>,
      )
    : null

  const hiddenFilterNoticeId = useId()
  const hiddenFilters = getGridHiddenFilters(table)
  let hiddenFilterNotice: ReactNode

  if (hiddenFilters.length) {
    const defaults = (
      <>
        <span>
          {labels.hiddenFilters(hiddenFilters.map(({ label }) => label))}
        </span>
        {(activeFilterControls == null ||
          activeFilterControls === false ||
          renderHiddenFilters) &&
          hiddenFilters.map(({ columnId, label, clear }) => (
            <button
              type="button"
              key={columnId}
              onClick={(event) =>
                clearFilterWithFocus(event.currentTarget, clear)
              }
            >
              {labels.clearHiddenFilter(label)}
            </button>
          ))}
      </>
    )

    hiddenFilterNotice = renderHiddenFilters
      ? renderHiddenFilters(hiddenFilters, defaults)
      : defaults
  }

  const hasHiddenFilterNotice =
    hiddenFilterNotice != null && hiddenFilterNotice !== false

  const descriptionIds =
    hasHiddenSortNotice || hasHiddenFilterNotice
      ? [
          describedBy,
          hasHiddenSortNotice ? hiddenSortNoticeId : undefined,
          hasHiddenFilterNotice ? hiddenFilterNoticeId : undefined,
        ]
          .filter(Boolean)
          .join(' ')
      : describedBy

  const loading = request?.status === 'loading'
  const notice = loading ? (
    <div role="status">{labels.loading}</div>
  ) : request?.status === 'error' ? (
    <div>
      <div role="alert">{request.message}</div>
      {request.retry && (
        <button type="button" onClick={request.retry}>
          {labels.retry}
        </button>
      )}
    </div>
  ) : null

  const more = loadMore ? getGridLoadMore(loadMore, request) : undefined
  const moreButton = more?.hasMore ? (
    <button type="button" disabled={more.disabled} onClick={more.load}>
      {labels.loadMore}
    </button>
  ) : null

  const autoLoadMore = loadMore?.auto !== false && more && !more.disabled
  const handleEndReached = autoLoadMore
    ? () => {
        onEndReached?.()
        more.load()
      }
    : onEndReached

  const paging = showPagination
    ? getGridPagination(table, {
        disabled: loading || request?.status === 'idle',
        hasNextPage,
      })
    : undefined

  const footer = paging
    ? renderControl(
        renderPagination,
        paging,
        <Pagination
          paging={paging}
          pageSizeOptions={pageSizeOptions}
          pageNavigation={pageNavigation}
        />,
      )
    : null

  function renderActions(row: GridRow<T>, handle?: SortableHandleProps) {
    const dragHandle = handle ? (
      <button
        {...handle}
        type="button"
        aria-label={labels.dragRow(getRowLabel(row))}
      >
        {labels.drag}
      </button>
    ) : null

    const pinning = showPinning ? getGridRowPinning(row) : undefined

    const pinningControls = pinning ? (
      <>
        {pinning.position !== 'top' && (
          <button
            type="button"
            aria-label={labels.rowPinLabel(getRowLabel(row), 'top')}
            onClick={() => pinning.setPosition('top')}
          >
            {labels.rowPinAction('top')}
          </button>
        )}
        {pinning.position !== 'bottom' && (
          <button
            type="button"
            aria-label={labels.rowPinLabel(getRowLabel(row), 'bottom')}
            onClick={() => pinning.setPosition('bottom')}
          >
            {labels.rowPinAction('bottom')}
          </button>
        )}
        {pinning.position && (
          <button
            type="button"
            aria-label={labels.rowPinLabel(getRowLabel(row), 'none')}
            onClick={() => pinning.setPosition(false)}
          >
            {labels.rowPinAction('none')}
          </button>
        )}
      </>
    ) : null

    const defaults = (
      <>
        {onRowActivate && (
          <button
            type="button"
            aria-label={labels.openRow(getRowLabel(row))}
            onClick={() => onRowActivate(row)}
          >
            {labels.open}
          </button>
        )}
        {handle && renderRowDragHandle
          ? renderRowDragHandle(row, handle, dragHandle)
          : dragHandle}
        {onRowReorder && (
          <RowMoveControls
            table={table}
            rowId={row.id}
            label={getRowLabel(row)}
            onReorder={onRowReorder}
            policy={rowReorderPolicy}
          />
        )}
        {pinning && renderRowPinning
          ? renderRowPinning(row, pinning, pinningControls)
          : pinningControls}
      </>
    )

    return renderRowActions ? renderRowActions(row, table, defaults) : defaults
  }

  const selectionAnchor = useRef<string | null>(null)

  function displayRow(
    row: GridRow<T>,
    index: number,
    sort?: SortableRowBindings,
  ) {
    const start = row.getStartVisibleCells()
    const center = row.getCenterVisibleCells()
    const end = row.getEndVisibleCells()
    const cells = [...start, ...center, ...end]
    const rowSelection = selection ? getGridRowSelection(row) : undefined
    function selectRow(checked: boolean, range = false) {
      if (!rowSelection || rowSelection.disabled) {
        return
      }

      if (range && row.getCanMultiSelect()) {
        const anchor = selectionAnchor.current

        if (
          anchor !== null &&
          setGridRowRangeSelected(table, anchor, row.id, checked)
        ) {
          return
        }

        setGridRowRangeSelected(table, row.id, row.id, checked)
      } else {
        rowSelection.setChecked(checked)
      }

      selectionAnchor.current = row.id
    }

    const selectByKeyboard =
      rowSelection && !rowSelection.disabled
        ? (range: boolean) => {
            if (!range || row.getCanMultiSelect()) {
              selectRow(!rowSelection.checked, range)
            }
          }
        : undefined

    const expansion = getGridRowExpansion(row)
    const hierarchyCell = cells.find((cell) => cell.getIsGrouped()) ?? cells[0]

    function navigateBranch(edge: 'start' | 'end', columnId: string) {
      if (expansion && expansion.expanded === (edge === 'start')) {
        expansion.setExpanded(edge === 'end')
        return true
      }

      if (edge === 'end') {
        return row.subRows.some((child) => keyboard.focus(child.id, columnId))
      }

      return (
        row.parentId !== undefined && keyboard.focus(row.parentId, columnId)
      )
    }

    function renderValue(cell: GridCell<T>, index: number) {
      const pin = cell.column.getIsPinned()
      const Template = cell.getIsAggregated()
        ? cell.column.columnDef.aggregatedCell
        : cell.column.columnDef.cell

      const placeholder = cell.getIsPlaceholder()
      const fallback =
        !placeholder && Template == null ? cell.renderValue() : null

      const text =
        fallback == null ||
        typeof fallback === 'boolean' ||
        isValidElement(fallback)
          ? fallback
          : String(fallback)

      const content = placeholder ? null : typeof Template === 'function' ? (
        <Template {...cell.getContext()} />
      ) : (
        (Template ?? text)
      )

      let disclosure: ReactNode = null

      const isHierarchyCell = cell === hierarchyCell

      if (isHierarchyCell && expansion) {
        const { expanded, childCount, setExpanded } = expansion
        const button = (
          <button
            type="button"
            aria-label={labels.toggleRowExpansion(
              getRowLabel(row),
              expanded,
              childCount,
            )}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {labels.expand(expanded, childCount)}
          </button>
        )

        disclosure = renderRowExpansion
          ? renderRowExpansion(row, expansion, button)
          : button
      }

      const defaults = (
        <>
          {disclosure}
          {content}
        </>
      )

      return (
        // biome-ignore lint/a11y/useAriaPropsSupportedByRole: Both cell and gridcell support aria-colindex.
        <div
          key={cell.id}
          {...keyboard.cell(
            row.id,
            cell.column.id,
            selectByKeyboard,
            treeGrid && isHierarchyCell && expansion
              ? () => expansion.setExpanded(!expansion.expanded)
              : onRowActivate
                ? () => onRowActivate(row)
                : undefined,
            treeGrid && isHierarchyCell
              ? (edge) => navigateBranch(edge, cell.column.id)
              : undefined,
          )}
          role={bodyCellRole}
          aria-expanded={
            treeGrid && isHierarchyCell ? expansion?.expanded : undefined
          }
          aria-colindex={index + 1 + Number(Boolean(selection))}
          data-grid-cell=""
          data-grid-column={cell.column.id}
          motion={pinnedMotion(pin)}
          style={{
            ...cellStyle,
            ...(pin && { backgroundColor: pinnedBackground }),
            ...(treeGrid &&
              isHierarchyCell &&
              row.depth > 0 && {
                paddingInlineStart: 6 + row.depth * 16,
              }),
            ...styles?.cell,
            boxSizing: 'border-box',
            width: cell.column.getSize(),
            flexShrink: 0,
            ...(pin && pinnedStyle),
          }}
        >
          {renderCell ? renderCell(cell, defaults) : defaults}
        </div>
      )
    }

    const content = (
      <>
        {rowSelection && (
          // biome-ignore lint/a11y/useAriaPropsSupportedByRole: Both cell and gridcell support aria-colindex.
          <div
            {...keyboard.cell(
              row.id,
              selectionKeyboardColumn,
              selectByKeyboard,
            )}
            role={bodyCellRole}
            aria-colindex={1}
            data-grid-cell=""
            style={{
              ...cellStyle,
              ...styles?.cell,
              boxSizing: 'border-box',
              width: actionWidth,
              flexShrink: 0,
            }}
          >
            {renderControl(
              renderRowSelection,
              row,
              <Checkbox.Root
                aria-label={labels.selectRow(getRowLabel(row))}
                disabled={rowSelection.disabled}
                checked={rowSelection.checked}
                indeterminate={rowSelection.indeterminate}
                onCheckedChange={(checked, details) => {
                  const event = details.event
                  const range =
                    details.reason === 'press' &&
                    event !== undefined &&
                    'shiftKey' in event &&
                    event.shiftKey === true &&
                    row.getCanMultiSelect()

                  if (range) {
                    details.cancel()
                  }

                  selectRow(checked, range)
                }}
              />,
            )}
          </div>
        )}
        {bodyTracks ? (
          <>
            {start.map(renderValue)}
            {bodyTracks.map((track) =>
              'index' in track ? (
                renderValue(center[track.index], start.length + track.index)
              ) : (
                <div
                  key={`column-gap-${track.key}`}
                  aria-hidden="true"
                  style={{ width: track.gap, flexShrink: 0 }}
                />
              ),
            )}
            {end.map((cell, index) =>
              renderValue(cell, start.length + center.length + index),
            )}
          </>
        ) : (
          cells.map(renderValue)
        )}
        {showActions && (
          // biome-ignore lint/a11y/useAriaPropsSupportedByRole: Both cell and gridcell support aria-colindex.
          <div
            {...keyboard.cell(
              row.id,
              actionsKeyboardColumn,
              undefined,
              onRowActivate ? () => onRowActivate(row) : undefined,
            )}
            role={bodyCellRole}
            aria-colindex={leaves.length + Number(Boolean(selection)) + 1}
            data-grid-cell=""
            style={{
              ...cellStyle,
              ...styles?.cell,
              boxSizing: 'border-box',
              width: rowActionsWidth,
              flexShrink: 0,
            }}
          >
            {renderActions(row, sort?.handleProps)}
          </div>
        )}
      </>
    )

    const rowStyle =
      typeof styles?.row === 'function' ? styles.row(row) : styles?.row

    const siblings = treeGrid
      ? (getTreeRowPosition?.(row) ?? siblingPositions?.get(row.id))
      : undefined

    const validSiblings =
      siblings &&
      Number.isSafeInteger(siblings.index) &&
      siblings.index > 0 &&
      (siblings.count === -1 ||
        (Number.isSafeInteger(siblings.count) &&
          siblings.count >= siblings.index))
        ? siblings
        : undefined

    return (
      <div
        key={row.id}
        role="row"
        motion={sort?.motion}
        {...keyboard.row}
        aria-rowindex={groups.length + pageOffset + index + 1}
        aria-level={treeGrid ? row.depth + 1 : undefined}
        aria-posinset={validSiblings?.index}
        aria-setsize={validSiblings?.count}
        style={{
          ...rowStyle,
          ...line,
          ...(sort?.layoutOffset && {
            transform: `translateY(${sort.layoutOffset}px)`,
          }),
          ...(sort?.dropPosition && {
            boxShadow: `inset 0 ${sort.dropPosition === 'before' ? 2 : -2}px currentColor`,
          }),
          ...(rowHeight !== undefined && {
            height: rowHeight,
            overflow: 'hidden',
          }),
        }}
        data-grid-selected={row.getIsSelected() ? '' : undefined}
        aria-selected={
          keyboardNavigation && rowSelection && !rowSelection.disabled
            ? rowSelection.checked
            : undefined
        }
      >
        {renderRow ? renderRow(row, content) : content}
      </div>
    )
  }

  const emptyState =
    !centerRows.length && (!request || request.status === 'ready')
      ? getGridEmptyState(table)
      : undefined

  const showEmptyBody = displayedCount === 0 || emptyState?.reason === 'page'
  let emptyContent: ReactNode = null

  if (emptyState) {
    let defaults = empty

    if (defaults === undefined) {
      switch (emptyState.reason) {
        case 'empty':
          defaults = <div role="status">{labels.empty}</div>
          break
        case 'filtered':
          defaults = (
            <>
              <div role="status">{labels.noMatches}</div>
              {renderAllFilterReset(emptyState.clearFilters)}
            </>
          )

          break
        case 'page':
          defaults = (
            <>
              <div role="status">{labels.emptyPage}</div>
              <button type="button" onClick={emptyState.firstPage}>
                {labels.returnToFirstPage}
              </button>
              {emptyState.lastPage && (
                <button type="button" onClick={emptyState.lastPage}>
                  {labels.returnToLastPage}
                </button>
              )}
            </>
          )

          break
      }
    }

    emptyContent = renderEmpty ? renderEmpty(emptyState, defaults) : defaults
  }

  const bodyProps: Omit<
    VirtualListProps<GridRow<T>>,
    'renderItem' | 'measurement' | 'estimatedRowHeight'
  > = {
    onEndReached: displayedCount > 0 ? handleEndReached : undefined,
    items: centerRows,
    empty: showEmptyBody ? emptyContent : undefined,
    refresh: refreshControl
      ? {
          refreshing: refreshControl.refreshing,
          offset: refresh?.offset ?? 0,
          onRefresh: refreshControl.refresh,
        }
      : undefined,
    itemKey: (row) => row.id,
    overscan: rowOverscan,
    onRange:
      keyboardNavigation || onBodyRangeChange
        ? (range) => {
            keyboard.rangeChanged(range)
            onBodyRangeChange?.(range)
          }
        : undefined,
    style: { ...styles?.body, flex: 1, minHeight: 0 },
  }

  const grid = (
    <div className={className} style={style}>
      {renderToolbar ? renderToolbar(table, toolbar) : toolbar}
      {activeFilterControls}
      {request && renderRequest ? renderRequest(request, notice) : notice}
      <div
        id={hiddenSortNoticeId}
        role="status"
        style={hasHiddenSortNotice ? undefined : visuallyHiddenStyle}
      >
        {hiddenSortNotice}
      </div>
      <div
        id={hiddenFilterNoticeId}
        role="status"
        style={hasHiddenFilterNotice ? undefined : visuallyHiddenStyle}
      >
        {hiddenFilterNotice}
      </div>
      {keyboardNavigation && (
        <span {...keyboard.beforeGrid} style={visuallyHiddenStyle} />
      )}
      <Scroll
        axis="x"
        ref={horizontalRef}
        style={{ ...styles?.viewport, height, direction: 'ltr' }}
        onViewportLayout={({ width }) => setViewportWidth(width)}
        scrollOffset={offset}
        onScroll={
          bodyTracks ? (event) => updateBodyColumns(event.offset.x) : undefined
        }
      >
        {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: The table, grid, and treegrid roles support accessible names. */}
        <div
          {...keyboard.grid}
          id={id}
          data-grid-table=""
          dir={direction}
          role={treeGrid ? 'treegrid' : keyboardNavigation ? 'grid' : 'table'}
          aria-label={label}
          aria-labelledby={labelledBy}
          aria-describedby={descriptionIds}
          aria-busy={loading}
          aria-multiselectable={
            keyboardNavigation &&
            selection &&
            table.options.enableMultiRowSelection !== false
              ? true
              : undefined
          }
          aria-rowcount={
            count == null ||
            !Number.isSafeInteger(count) ||
            !Number.isSafeInteger(groups.length + count) ||
            count < 0 ||
            displayedCount > rows.length ||
            (displayedCount > 0 && pageOffset + displayedCount > count)
              ? -1
              : groups.length + count
          }
          aria-colcount={
            leaves.length + Number(Boolean(selection)) + Number(showActions)
          }
          style={{
            ...styles?.table,
            display: 'flex',
            flexDirection: 'column',
            direction,
            width: direction === 'rtl' ? Math.max(width, viewportWidth) : width,
            height,
          }}
        >
          <div
            data-grid-header=""
            role="rowgroup"
            style={{ ...styles?.header, flexShrink: 0 }}
          >
            {groups.map((group, index) => (
              <div
                key={group.id}
                role="row"
                aria-rowindex={index + 1}
                style={line}
              >
                {selection && (
                  <div
                    role="columnheader"
                    aria-colindex={1}
                    style={{
                      ...cellStyle,
                      ...styles?.headerCell,
                      boxSizing: 'border-box',
                      width: actionWidth,
                      flexShrink: 0,
                    }}
                  >
                    {index === 0 &&
                      renderControl(
                        renderPageSelection,
                        table,
                        <Checkbox.Root
                          aria-label={labels.selectPage}
                          checked={pageSelection?.checked}
                          indeterminate={pageSelection?.indeterminate}
                          disabled={pageSelection?.disabled}
                          onCheckedChange={pageSelection?.setChecked}
                        />,
                      )}
                  </div>
                )}
                {group.headers.map(({ header, pin, firstColumn }) => {
                  const defaults = header.isPlaceholder ? null : (
                    <HeaderActions
                      header={header}
                      table={table}
                      direction={direction}
                      filters={columnFilters}
                      facetCounts={facetCounts?.get(header.column.id)}
                      renderFilter={renderColumnFilter}
                      resize={resizeColumns}
                      reorder={reorderColumns}
                    />
                  )

                  return (
                    <div
                      key={header.id}
                      role="columnheader"
                      data-grid-column={header.column.id}
                      motion={pinnedMotion(pin)}
                      aria-colindex={firstColumn + Number(Boolean(selection))}
                      aria-colspan={header.colSpan}
                      aria-sort={
                        primarySort && header === sortedHeader
                          ? primarySort.desc
                            ? 'descending'
                            : 'ascending'
                          : undefined
                      }
                      style={{
                        ...cellStyle,
                        ...(pin && { backgroundColor: pinnedBackground }),
                        ...styles?.headerCell,
                        boxSizing: 'border-box',
                        width: header.getSize(),
                        flexShrink: 0,
                        ...(pin && pinnedStyle),
                      }}
                    >
                      {renderHeader
                        ? renderHeader(header, table, defaults)
                        : defaults}
                    </div>
                  )
                })}
                {showActions && (
                  <div
                    role="columnheader"
                    aria-colindex={
                      leaves.length + Number(Boolean(selection)) + 1
                    }
                    style={{
                      ...cellStyle,
                      ...styles?.headerCell,
                      boxSizing: 'border-box',
                      width: rowActionsWidth,
                      flexShrink: 0,
                    }}
                  >
                    {labels.actions}
                  </div>
                )}
              </div>
            ))}
          </div>
          {topRows.length > 0 && (
            <div
              role="rowgroup"
              data-grid-pinned-rows="top"
              style={{
                ...styles?.pinnedRows,
                maxHeight: height / 3,
                overflowY: 'auto',
              }}
            >
              {topRows.map((row, index) => displayRow(row, index))}
            </div>
          )}
          {showEmptyBody && !refreshControl ? (
            <div style={{ ...styles?.body, flex: 1, minHeight: 0 }}>
              {emptyContent}
            </div>
          ) : dragRowHeight !== undefined && onRowReorder ? (
            <SortableGridBody
              listRef={listRef}
              body={bodyProps}
              rowHeight={dragRowHeight}
              disabled={!getGridRowOrder(table)}
              policy={rowReorderPolicy}
              getRowLabel={getRowLabel}
              onDragEvent={onRowDragEvent}
              renderDragStatus={renderRowDragStatus}
              renderRow={(row, index, sort) =>
                displayRow(row, topRows.length + index, sort)
              }
              onReorder={(move) => {
                const target = centerRows[move.to]

                if (target) {
                  requestGridRowMove(
                    table,
                    move.id,
                    target,
                    move.input,
                    onRowReorder,
                    rowReorderPolicy,
                  )
                }
              }}
            />
          ) : (
            <VirtualList
              {...bodyProps}
              ref={listRef}
              {...(rowMeasurement === 'exact'
                ? { measurement: rowMeasurement, estimatedRowHeight }
                : {
                    estimatedRowHeight: rowHeight ?? estimatedRowHeight ?? 44,
                  })}
              renderItem={(row, index) =>
                displayRow(row, topRows.length + index)
              }
            />
          )}
          {bottomRows.length > 0 && (
            <div
              role="rowgroup"
              data-grid-pinned-rows="bottom"
              style={{
                ...styles?.pinnedRows,
                maxHeight: height / 3,
                overflowY: 'auto',
              }}
            >
              {bottomRows.map((row, index) =>
                displayRow(row, topRows.length + centerRows.length + index),
              )}
            </div>
          )}
        </div>
      </Scroll>
      {keyboardNavigation && (
        <span {...keyboard.afterGrid} style={visuallyHiddenStyle} />
      )}
      {renderFooter ? renderFooter(table, footer) : footer}
      {more && renderLoadMore ? renderLoadMore(more, moreButton) : moreButton}
    </div>
  )

  return (
    <GridMessagesContext.Provider value={labels}>
      <ColumnFilterDraftContext.Provider value={columnFilterDrafts}>
        {renderGrid ? renderGrid(table, grid) : grid}
      </ColumnFilterDraftContext.Provider>
    </GridMessagesContext.Provider>
  )
}

function renderControl<T>(
  render: ((value: T, defaults: ReactNode) => ReactNode) | undefined,
  value: T,
  defaults: ReactNode,
) {
  return render ? render(value, defaults) : defaults
}
