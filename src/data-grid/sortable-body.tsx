import type { RowData } from '@tanstack/table-core'
import type { VirtualListHandle, VirtualListProps } from 'one'
import { VirtualList } from 'one/ui'
import { useValue } from 'one/values'
import { type ReactNode, type RefObject, useMemo, useState } from 'react'

import {
  SortableList,
  type SortableReorder,
  type SortableRowBindings,
} from 'onyxia/sortable-list/index.js'

import type {
  GridRowDragEvent,
  GridRowReorderPolicy,
  GridTable,
} from 'onyxia/data-grid/index.js'

import { useGridMessages } from 'onyxia/data-grid/messages.js'

type GridRow<T extends RowData> = ReturnType<
  GridTable<T>['getRowModel']
>['rows'][number]

type BodyProps<T extends RowData> = Omit<
  VirtualListProps<GridRow<T>>,
  'renderItem' | 'measurement' | 'estimatedRowHeight'
>

export function SortableGridBody<T extends RowData>({
  listRef,
  body,
  rowHeight,
  disabled,
  policy,
  getRowLabel,
  onDragEvent,
  renderDragStatus,
  onReorder,
  renderRow,
}: {
  listRef: RefObject<VirtualListHandle | null>
  body: BodyProps<T>
  rowHeight: number
  disabled: boolean
  policy?: GridRowReorderPolicy<T>
  getRowLabel: (row: GridRow<T>) => string
  onDragEvent?: (event: GridRowDragEvent<T>) => void
  renderDragStatus?: (
    event: GridRowDragEvent<T> | null,
    defaults: ReactNode,
  ) => ReactNode
  onReorder: (move: SortableReorder) => void
  renderRow: (
    row: GridRow<T>,
    index: number,
    bindings: SortableRowBindings,
  ) => ReactNode
}) {
  const offset = useValue(0)
  const labels = useGridMessages()
  const [status, setStatus] = useState<{
    event: GridRowDragEvent<T>
    label: string
  } | null>(null)

  const count = body.items.length
  const layouts = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => ({
        top: index * rowHeight,
        height: rowHeight,
      })),
    [count, rowHeight],
  )

  const announcement = (
    <span
      role="status"
      aria-atomic="true"
      style={{
        position: 'absolute',
        width: 1,
        height: 1,
        overflow: 'hidden',
        clipPath: 'inset(50%)',
      }}
    >
      {status &&
        labels.rowDragStatus(
          status.event.phase,
          status.label,
          status.event.to + 1,
          status.event.count,
        )}
    </span>
  )

  return (
    <SortableList
      items={body.items}
      getId={(row) => row.id}
      itemLayouts={layouts}
      renderRange="external"
      disabled={disabled}
      isItemDisabled={policy?.isDisabled}
      canReorder={
        policy?.canMove
          ? ({ item, to }) => {
              const target = body.items[to]

              return (
                target !== undefined &&
                policy.canMove?.(item, item.index, target.index) !== false
              )
            }
          : undefined
      }
      scrollAdapter={{
        readOffset: () => offset.get(),
        scrollTo: (y) => listRef.current?.scrollTo({ y, animated: false }),
        readContentHeight: () => count * rowHeight,
      }}
      onReorder={(_rows, move) => onReorder(move)}
      onSortEvent={({ item, input, ...details }) => {
        if (input === 'action') {
          return
        }

        const event = { ...details, input, id: item.id, item: item.original }

        setStatus({ event, label: getRowLabel(item) })
        onDragEvent?.(event)
      }}
      renderViewport={(measure, _rows, { retainedIndices, renderRowAt }) => (
        <>
          <div
            ref={measure}
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 0,
            }}
          >
            <VirtualList
              {...body}
              ref={listRef}
              estimatedRowHeight={rowHeight}
              scrollOffset={offset}
              pinnedIndices={retainedIndices}
              renderItem={(_row, index) => renderRowAt(index)}
            />
          </div>
          {renderDragStatus
            ? renderDragStatus(status?.event ?? null, announcement)
            : announcement}
        </>
      )}
      renderItem={(row, index, bindings) => (
        <div
          ref={bindings.rowRef}
          style={{
            height: rowHeight,
            position: 'relative',
            zIndex: bindings.isDragging ? 2 : undefined,
          }}
        >
          {renderRow(row, index, bindings)}
        </div>
      )}
    />
  )
}
