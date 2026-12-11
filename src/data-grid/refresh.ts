import type {
  DataGridRefresh,
  DataGridRequest,
  GridRefreshControls,
} from 'onyxia/data-grid/index.js'

/** Gets the shared refresh state and action for toolbar and pull-to-refresh controls. */
export function getGridRefresh(
  options: DataGridRefresh,
  request?: DataGridRequest,
): GridRefreshControls {
  const loading = request?.status === 'loading'
  const refreshing = options.refreshing ?? loading
  const disabled = refreshing || loading || request?.status === 'idle'

  return {
    refreshing,
    disabled,
    refresh() {
      if (!disabled) {
        options.refresh()
      }
    },
  }
}
