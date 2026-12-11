import type { SortableEvent } from 'onyxia/sortable-list/index.js'
import { createContext, useContext } from 'react'

/** Default English strings and formatters for the grid's built-in presentation. */
export const defaultGridMessages = {
  /** Global search input label. */
  search: 'Search rows',
  /** Label for an individual column filter. */
  filter: (column: string): string => `Filter ${column}`,
  /** Lower-bound input label for a numeric column filter. */
  filterMinimum: (column: string): string => `Minimum ${column}`,
  /** Upper-bound input label for a numeric column filter. */
  filterMaximum: (column: string): string => `Maximum ${column}`,
  /** Start input label for a calendar-date filter. */
  filterStartDate: (column: string): string => `Start date for ${column}`,
  /** End input label for a calendar-date filter. */
  filterEndDate: (column: string): string => `End date for ${column}`,
  /** Format hint for date inputs. */
  dateFilterFormat: 'YYYY-MM-DD',
  /** Describes the requirements for calendar-date bounds. */
  invalidDateRange:
    'Enter dates as YYYY-MM-DD with the start no later than the end.',
  /** Button for applying a range filter. */
  applyFilter: (column: string): string => `Apply ${column} filter`,
  /** Describes the requirements for numeric column filter bounds. */
  invalidNumberRange:
    'Enter numbers with the minimum no greater than the maximum.',
  /** Unfiltered option for a boolean column filter. */
  booleanFilterAny: 'Any',
  /** Labels true and false in a boolean column filter. */
  booleanFilterValue: (value: boolean): string => (value ? 'Yes' : 'No'),
  /** Label for searching only the choices in a facet picker. */
  searchFacetChoices: (column: string): string => `Search ${column} choices`,
  /** Selects all choices matching the current facet search. */
  selectMatchingFacetChoices: 'Select matching choices',
  /** Clears selected choices matching the current facet search. */
  clearMatchingFacetChoices: 'Clear matching choices',
  /** Shown when the facet picker has no matching choices. */
  noFacetChoices: 'No matching choices',
  /** Counted facet choice label. */
  facetChoice: (
    value: string | number | boolean | null,
    count: number,
  ): string => `${value ?? 'Blank'} (${count})`,
  /** Selection count announcement. */
  selected: (count: number): string => `${count} selected`,
  /** Counts selected rows outside the current page or view. */
  selectedOutsideView: (count: number): string => `${count} outside this view`,
  /** Clear selection button. */
  clearSelection: 'Clear selection',
  /** Clear selections only in the current page and pinned regions. */
  clearDisplayedSelection: 'Clear selection in this view',
  /** Page selection checkbox label. */
  selectPage: 'Select current page',
  /** Individual row checkbox label. */
  selectRow: (row: string): string => `Select ${row}`,
  /** Empty body fallback. */
  empty: 'No rows',
  /** Announcement when active filters have no matches. */
  noMatches: 'No matching rows',
  /** Button that clears search and column filters. */
  clearFilters: 'Clear filters',
  /** Button that clears search while keeping column filters. */
  clearSearch: 'Clear search',
  /** Announcement when the current page has no rows. */
  emptyPage: 'No rows on this page',
  /** Recovery button in an empty page. */
  returnToFirstPage: 'Return to first page',
  /** Recovery button when an empty page is past the last available page. */
  returnToLastPage: 'Return to last available page',
  /** Request-in-progress announcement. */
  loading: 'Loading rows…',
  /** Button that requests another batch of rows. */
  loadMore: 'Load more rows',
  /** Button that requests fresh rows. */
  refresh: 'Refresh rows',
  /** Label of the refresh button while a refresh is in flight. */
  refreshing: 'Refreshing rows…',
  /** Retry button after a request failure. */
  retry: 'Retry',
  /** Row actions column header. */
  actions: 'Actions',
  /** Visible row activation button label. */
  open: 'Open',
  /** Accessible row activation label. */
  openRow: (row: string): string => `Open ${row}`,
  /** Visible row pinning action. */
  rowPinAction: (position: 'top' | 'bottom' | 'none'): string =>
    position === 'none'
      ? 'Unpin'
      : position === 'top'
        ? 'Pin top'
        : 'Pin bottom',
  /** Accessible row pinning action. */
  rowPinLabel: (row: string, position: 'top' | 'bottom' | 'none'): string =>
    position === 'none' ? `Unpin ${row}` : `Pin ${row} to ${position}`,
  /** Visible label for a row drag handle. */
  drag: 'Drag',
  /** Accessible label for a row drag handle. */
  dragRow: (row: string): string => `Drag ${row}`,
  /** Announces the current phase and one-based position of a row drag. */
  rowDragStatus: (
    phase: SortableEvent<unknown>['phase'],
    row: string,
    position: number,
    count: number,
  ): string => {
    switch (phase) {
      case 'start':
        return `Picked up ${row}, position ${position} of ${count}`
      case 'move':
        return `${row}, position ${position} of ${count}`
      case 'drop':
        return `Dropped ${row} at position ${position} of ${count}`
      case 'cancel':
        return `Canceled moving ${row}`
    }
  },
  /** Visible action that moves a row in the manual order. */
  rowStep: (direction: 'earlier' | 'later'): string =>
    direction === 'earlier' ? 'Earlier' : 'Later',
  /** Accessible action that moves a named row. */
  rowStepLabel: (row: string, direction: 'earlier' | 'later'): string =>
    `Move ${row} ${direction}`,
  /** Toolbar action for expanding all branches. */
  expandAll: 'Expand all',
  /** Toolbar action for collapsing all branches. */
  collapseAll: 'Collapse all',
  /** Group or tree disclosure label. */
  expand: (expanded: boolean, children: number): string =>
    `${expanded ? 'Collapse' : 'Expand'}${children > 0 ? ` (${children})` : ''}`,
  /** Accessible group or tree disclosure label. */
  toggleRowExpansion: (
    row: string,
    expanded: boolean,
    children: number,
  ): string =>
    `${expanded ? 'Collapse' : 'Expand'} ${row}${children > 0 ? ` (${children})` : ''}`,
  /** Header suffix for the current sort direction, including its spacing. */
  sorted: (direction: 'asc' | 'desc'): string =>
    direction === 'asc' ? ' (ascending)' : ' (descending)',
  /** Summarizes active sorts on hidden columns. */
  hiddenSorts: (items: readonly string[]): string =>
    `Sorting by hidden columns: ${items.join(', ')}`,
  /** Names columns whose active filters remain hidden. */
  hiddenFilters: (items: readonly string[]): string =>
    `Filtering by hidden columns: ${items.join(', ')}`,
  /** Accessible name for the list of applied column filters. */
  activeColumnFilters: 'Active column filters',
  /** Describes an applied numeric range, including open bounds. */
  activeFilterRange: (
    minimum: string | undefined,
    maximum: string | undefined,
  ): string =>
    minimum === undefined
      ? `At most ${maximum ?? ''}`
      : maximum === undefined
        ? `At least ${minimum}`
        : `${minimum} to ${maximum}`,
  /** Joins the selected values in an applied filter. */
  activeFilterValues: (values: readonly string[]): string => values.join(', '),
  /** Represents a selected null or blank facet. */
  blankFilterValue: 'Blank',
  /** Clears an applied column filter. */
  clearColumnFilter: (column: string): string => `Clear ${column} filter`,
  /** Clears a hidden column's filter. */
  clearHiddenFilter: (column: string): string => `Clear ${column} filter`,
  /** Opens the multi-column sort panel. */
  sortColumns: 'Sort columns',
  /** Sort priority annotation, including its spacing. */
  sortPriority: (priority: number): string => ` (priority ${priority})`,
  /** Visible label for a sort-priority move. */
  sortPriorityStep: (direction: 'earlier' | 'later'): string =>
    direction === 'earlier' ? 'Earlier' : 'Later',
  /** Accessible sort-priority move label. */
  moveColumnSort: (column: string, direction: 'earlier' | 'later'): string =>
    `Move ${column} sort ${direction}`,
  /** Visible direction button in the sort panel. */
  sortDirection: (direction: 'asc' | 'desc'): string =>
    direction === 'asc' ? 'Ascending' : 'Descending',
  /** Accessible sort-direction button in the sort panel. */
  sortColumn: (column: string, direction: 'asc' | 'desc'): string =>
    `Sort ${column} ${direction === 'asc' ? 'ascending' : 'descending'}`,
  /** Visible remove-sort button. */
  removeSort: 'Remove',
  /** Accessible remove-sort label. */
  removeColumnSort: (column: string): string => `Remove ${column} sort`,
  /** Column settings action for hiding or showing a column. */
  visibility: (column: string, visible: boolean): string =>
    `${visible ? 'Hide' : 'Show'} ${column}`,
  /** Column grouping button. */
  groupColumn: (column: string): string => `Group ${column}`,
  /** Column pinning button for a physical edge. */
  pinColumn: (column: string, edge: 'left' | 'right'): string =>
    `Pin ${column} ${edge}`,
  /** Restore default column settings. */
  resetColumns: 'Reset columns',
  /** Label for a column width entry field. */
  columnWidth: (column: string): string => `Width of ${column} in pixels`,
  /** Applies the entered width for a column. */
  applyColumnWidth: (column: string): string => `Apply ${column} width`,
  /** Restores the initial width for a single column. */
  resetColumnWidth: (column: string): string => `Reset ${column} width`,
  /** Pointer and keyboard handle label. */
  columnHandle: (column: string, action: 'resize' | 'reorder'): string =>
    `${action === 'resize' ? 'Resize' : 'Move'} ${column}`,
  /** Visible button for a discrete resize or reorder action. */
  columnStep: (action: 'resize' | 'reorder', increase: boolean): string =>
    action === 'resize'
      ? increase
        ? 'Widen'
        : 'Narrow'
      : increase
        ? 'Move later'
        : 'Move earlier',
  /** Accessible label for a discrete resize or reorder action. */
  columnStepLabel: (
    column: string,
    action: 'resize' | 'reorder',
    increase: boolean,
    width: number,
  ): string =>
    action === 'resize'
      ? `${increase ? 'Widen' : 'Narrow'} ${column}, current width ${width} pixels`
      : `Move ${column} ${increase ? 'later' : 'earlier'}`,
  /** First page button. */
  firstPage: 'First page',
  /** Last page button. */
  lastPage: 'Last page',
  /** Direct page input label. */
  jumpToPage: 'Jump to page',
  /** Describes the valid range when the jump input contains an invalid page. */
  invalidPage: (count: number): string => `Enter a page from 1 to ${count}.`,
  /** Direct page submit button. */
  goToPage: 'Go to page',
  /** Label for a known total number of pages. */
  pageCount: (count: number): string => `${count} pages`,
  /** Previous page button. */
  previousPage: 'Previous page',
  /** Next page button. */
  nextPage: 'Next page',
  /** Current page announcement, using a one-based page number. */
  page: (page: number): string => `Page ${page}`,
  /** Page size selector label. */
  rowsPerPage: 'Rows per page',
  /** Visible label for each numeric page size. */
  pageSize: (size: number): string => String(size),
}

/** Strings and formatters used by the default grid presentation. */
export type DataGridMessages = typeof defaultGridMessages

export const GridMessagesContext = createContext(defaultGridMessages)

export function useGridMessages() {
  return useContext(GridMessagesContext)
}
