import type { RowData } from '@tanstack/table-core'
import type { VirtualListHandle, VirtualListProps } from 'one'
import { VirtualList } from 'one/ui'
import { useValue } from 'one/values'
import { type ReactNode, type RefObject, useMemo } from 'react'

import {
  SortableList,
  type SortableReorder,
  type SortableRowBindings,
} from '../sortable-list/index.tsx'

import type { GridRowReorderPolicy, GridTable } from './index.tsx'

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
  onReorder,
  renderRow,
}: {
  listRef: RefObject<VirtualListHandle | null>
  body: BodyProps<T>
  rowHeight: number
  disabled: boolean
  policy?: GridRowReorderPolicy<T>
  onReorder: (move: SortableReorder) => void
  renderRow: (
    row: GridRow<T>,
    index: number,
    bindings: SortableRowBindings,
  ) => ReactNode
}) {
  const offset = useValue(0)
  const count = body.items.length
  const layouts = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => ({
        top: index * rowHeight,
        height: rowHeight,
      })),
    [count, rowHeight],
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
      renderViewport={(measure, _rows, { retainedIndices, renderRowAt }) => (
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
