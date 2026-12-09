import { type VirtualListHandle } from 'one'
import { VirtualList } from 'one/ui'
import { useValue } from 'one/values'
import { SortableList } from 'onyxia/sortable-list'
import { useRef, useState } from 'react'

const rowHeight = 48
const initial = Array.from({ length: 120 }, (_, index) => index + 1)
const itemLayouts = initial.map((_, index) => ({ top: index * rowHeight, height: rowHeight }))
const getId = String

export default function VirtualSortableExample() {
  const [items, setItems] = useState(initial)
  const viewport = useRef<VirtualListHandle>(null)
  const offset = useValue(0)

  return (
    <main style={{ padding: 16, maxWidth: 520 }}>
      <h1>Virtual sortable list</h1>
      <SortableList
        items={items}
        getId={getId}
        itemLayouts={itemLayouts}
        renderRange="external"
        scrollAdapter={{
          readOffset: () => offset.get(),
          scrollTo: (y) => viewport.current?.scrollTo({ y, animated: false }),
          readContentHeight: () => items.length * rowHeight,
        }}
        onReorder={setItems}
        renderViewport={(measure, _rows, { retainedIndices, renderRowAt }) => (
          <div ref={measure} data-testid="virtual-sortable-viewport" style={{ height: 288, display: 'flex' }}>
            <VirtualList
              ref={viewport}
              items={items}
              itemKey={getId}
              estimatedRowHeight={rowHeight}
              scrollOffset={offset}
              pinnedIndices={retainedIndices}
              style={{ flex: 1, minHeight: 0 }}
              renderItem={(_item, index) => renderRowAt(index)}
            />
          </div>
        )}
        renderItem={(item, index, { rowRef, handleProps, motion, layoutOffset }) => (
          <div ref={rowRef} style={{ height: rowHeight }}>
            <div
              motion={motion}
              style={{ display: 'flex', alignItems: 'center', height: rowHeight, gap: 12, transform: `translateY(${layoutOffset}px)` }}
            >
              <button {...handleProps} type="button" aria-label={`Drag virtual item ${item}`}>Drag</button>
              <span data-testid={`virtual-sortable-position-${index}`}>Item {item}</span>
            </div>
          </div>
        )}
      />
    </main>
  )
}
