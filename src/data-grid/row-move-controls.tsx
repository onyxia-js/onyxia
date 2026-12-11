import type { RowData } from '@tanstack/table-core'
import { useLayoutEffect, useRef } from 'react'
import type { SortableReorder } from 'onyxia/sortable-list/index.js'
import type {
  DataGridProps,
  GridRowReorderPolicy,
  GridTable,
} from 'onyxia/data-grid/index.js'

import { useGridMessages } from 'onyxia/data-grid/messages.js'
import { getGridRowSteps } from 'onyxia/data-grid/row-reorder.js'

type Direction = 'earlier' | 'later'

export function RowMoveControls<T extends RowData>({
  table,
  rowId,
  label,
  onReorder,
  policy,
}: {
  table: GridTable<T>
  rowId: string
  label: string
  onReorder: NonNullable<DataGridProps<T>['onRowReorder']>
  policy?: GridRowReorderPolicy<T>
}) {
  const labels = useGridMessages()
  const earlier = useRef<HTMLButtonElement>(null)
  const later = useRef<HTMLButtonElement>(null)
  const pending = useRef<{
    button: HTMLButtonElement
    direction: Direction
    move: SortableReorder
  }>(null)

  useLayoutEffect(() => {
    const request = pending.current

    if (!request) {
      return
    }

    const { button, direction, move } = request
    const { activeElement, body } = button.ownerDocument

    if (activeElement && activeElement !== body && activeElement !== button) {
      pending.current = null
      return
    }

    const { rows } = table.getCoreRowModel()

    if (rows[move.from]?.id === move.id) {
      return
    }

    pending.current = null

    if (
      rows[move.to]?.id !== move.id ||
      (rows[move.to - 1]?.id ?? null) !== move.previousId ||
      (rows[move.to + 1]?.id ?? null) !== move.nextId
    ) {
      return
    }

    const preferred = direction === 'earlier' ? earlier.current : later.current
    const alternate = direction === 'earlier' ? later.current : earlier.current
    const target = preferred?.hasAttribute('disabled') ? alternate : preferred

    if (target && !target.hasAttribute('disabled')) {
      target.focus({ preventScroll: true })
    }
  })

  const availability = getGridRowSteps(table, rowId, onReorder, policy)

  function move(direction: Direction) {
    const button = direction === 'earlier' ? earlier.current : later.current

    const actions = getGridRowSteps(
      table,
      rowId,
      (data, move) => {
        if (button && button.ownerDocument.activeElement === button) {
          pending.current = { button, direction, move }
        } else {
          pending.current = null
        }

        onReorder(data, move)
      },
      policy,
    )

    actions[direction]?.()
  }

  return (
    <>
      <button
        ref={earlier}
        type="button"
        disabled={!availability.earlier}
        aria-label={labels.rowStepLabel(label, 'earlier')}
        onClick={() => move('earlier')}
      >
        {labels.rowStep('earlier')}
      </button>
      <button
        ref={later}
        type="button"
        disabled={!availability.later}
        aria-label={labels.rowStepLabel(label, 'later')}
        onClick={() => move('later')}
      >
        {labels.rowStep('later')}
      </button>
    </>
  )
}
