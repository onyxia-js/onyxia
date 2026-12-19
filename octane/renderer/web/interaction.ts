import { rowWindow, rowHeight } from '../window'
import { createElement, useState } from 'octane'

export function ScrollView({ children, onScroll, height }) {
  return createElement(
    'div',
    {
      style: {
        overflowY: 'auto',
        height: height === undefined ? '52vh' : height + 'px',
        flexShrink: 0,
      },
      onScroll: (e) => onScroll?.(e.currentTarget.scrollTop),
    },
    children,
  )
}

export function ScrollRow({ children }) {
  return createElement(
    'div',
    {
      style: {
        height: rowHeight + 'px',
        display: 'flex',
        alignItems: 'center',
        paddingLeft: '16px',
      },
    },
    children,
  )
}

export function Draggable({ children, onDrag, onReturn, onPress, returnDuration = 320 }) {
  function release(e) {
    const el = e.currentTarget

    if (el.dataset.pointer !== String(e.pointerId)) {
      return
    }

    delete el.dataset.pointer
    if (e.type === 'pointerup' && !el.dataset.dragging) {
      onPress?.()
    }

    el.style.transition = 'transform ' + returnDuration + 'ms ease-out'
    el.style.transform = 'translateX(0px)'
  }

  return createElement(
    'div',
    {
      style: {
        width: '144px',
        padding: '16px',
        boxSizing: 'border-box',
        backgroundColor: '#a5e7dc',
        borderRadius: '12px',
        margin: '16px auto',
        touchAction: 'pan-y',
        userSelect: 'none',
        cursor: 'grab',
      },
      onPointerDown(e) {
        const el = e.currentTarget

        if (!e.isPrimary || e.button !== 0) {
          return
        }

        el.setPointerCapture(e.pointerId)
        el.dataset.pointer = String(e.pointerId)
        el.dataset.start = String(e.clientX)
        delete el.dataset.dragging
        el.style.transition = 'none'
        el.style.transform = 'translateX(0px)'
      },
      onPointerMove(e) {
        const el = e.currentTarget

        if (el.dataset.pointer !== String(e.pointerId)) {
          return
        }

        const x = Math.max(-100, Math.min(100, e.clientX - Number(el.dataset.start)))

        if (!el.dataset.dragging && Math.abs(x) < 7) {
          return
        }

        el.dataset.dragging = '1'
        el.style.transform = 'translateX(' + x + 'px)'
        onDrag?.(x)
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
      onTransitionEnd(e) {
        if (e.target === e.currentTarget && e.propertyName === 'transform') {
          onReturn?.()
        }
      },
    },
    children,
  )
}

export function VirtualList({ items, height, overscan, itemKey, renderItem, onScroll }) {
  const [offset, setOffset] = useState(0)
  const { first, end, before, after } = rowWindow(items.length, offset, height, overscan)
  const rows = []

  for (let i = first; i < end; i++) {
    const item = items[i]

    rows.push(createElement(ScrollRow, { key: itemKey(item, i) }, renderItem(item, i)))
  }

  return createElement(
    ScrollView,
    {
      height,
      onScroll: (y: number) => {
        setOffset(y)
        onScroll?.(y)
      },
    },
    createElement('div', { style: { height: before + 'px' } }),
    ...rows,
    createElement('div', { style: { height: after + 'px' } }),
  )
}
