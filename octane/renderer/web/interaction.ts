import { createElement } from 'octane'

export function ScrollView({ children, onScroll }) {
  return createElement(
    'div',
    {
      style: { overflowY: 'auto', height: '52vh' },
      onScroll: (e) => onScroll?.(e.currentTarget.scrollTop),
    },
    children,
  )
}

export function ScrollRow({ children }) {
  return createElement(
    'div',
    { style: { height: '52px', display: 'flex', alignItems: 'center', paddingLeft: '16px' } },
    children,
  )
}

export function Draggable({ children, onDrag, onReturn }) {
  function release(e) {
    const el = e.currentTarget

    if (el.dataset.pointer !== String(e.pointerId)) {
      return
    }

    delete el.dataset.pointer
    el.style.transition = 'transform 320ms ease-out'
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
        el.style.transition = 'none'
        el.style.transform = 'translateX(0px)'
      },
      onPointerMove(e) {
        const el = e.currentTarget

        if (el.dataset.pointer !== String(e.pointerId)) {
          return
        }

        const x = Math.max(-100, Math.min(100, e.clientX - Number(el.dataset.start)))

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
