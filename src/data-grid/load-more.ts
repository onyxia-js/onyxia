import type {
  DataGridLoadMore,
  DataGridRequest,
  GridLoadMoreControls,
} from 'onyxia/data-grid/index.js'

/** Gets load-more availability and an action that respects the current request state. */
export function getGridLoadMore(
  options: DataGridLoadMore,
  request?: DataGridRequest,
): GridLoadMoreControls {
  const { hasMore } = options
  const disabled =
    !hasMore || (request !== undefined && request.status !== 'ready')

  return {
    hasMore,
    disabled,
    load() {
      if (!disabled) {
        options.load()
      }
    },
  }
}
