import { Rounded } from 'onyxia/polish/corners.js'
import { useAnchorOrigin } from 'onyxia/polish/transitions.js'
import { usePresentation, type PresentationMotion } from 'onyxia/controls/motion.js'
import { useWindowSize } from 'one'
import { Focus, type Popover } from 'one/ui'
import type { JSX } from 'one/jsx'
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'

import { useModalSurface } from 'onyxia/controls/modal.js'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'

export function changeDetails<R extends string>(reason: R, event?: Event) {
  let canceled = false

  return {
    reason,
    event,
    cancel() {
      canceled = true
    },
    get canceled() {
      return canceled
    },
  }
}

type Options = Pick<
  ComponentProps<typeof Popover.Root>,
  'open' | 'onOpenChange' | 'presentation' | 'disableFocus'
>

type Reason = Parameters<NonNullable<Options['onOpenChange']>>[1]['reason']
type Kind = 'menu' | 'context' | 'popover' | 'tooltip'
function usePopup({
  open: controlled,
  onOpenChange,
  presentation,
  disableFocus,
  kind,
}: Options & { kind: Kind }) {
  const [inner, setInner] = useState(false)
  const open = controlled ?? inner
  const anchor = useRef<HTMLElement | null>(null)
  const items = useRef(new Set<HTMLElement>())
  const point = useRef<{ x: number; y: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const id = useId()
  const { width, height } = useWindowSize()
  const sheet = presentation === 'sheet' || (presentation === 'adaptive' && width < 600)
  function clear() {
    clearTimeout(timer.current)
  }

  useEffect(() => clear, [])

  function change(next: boolean, reason: Reason, event?: Event) {
    clear()

    const details = changeDetails(reason, event)

    onOpenChange?.(next, details)
    if (!details.canceled) {
      setInner(next)
    }
  }

  function schedule(next: boolean, delay: number) {
    clear()
    timer.current = setTimeout(() => change(next, 'trigger-hover'), delay)
  }

  return {
    open,
    anchor,
    point,
    items,
    change,
    schedule,
    clear,
    id,
    kind,
    sheet,
    width,
    height,
    preview: disableFocus || kind === 'tooltip',
    menu: kind === 'menu' || kind === 'context',
  }
}

const Context = createContext<ReturnType<typeof usePopup> | null>(null)
function useParts() {
  const parts = useContext(Context)

  if (!parts) {
    throw new Error('Popup parts require a matching root')
  }

  return parts
}

function root(kind: Kind) {
  return function Root({ children, ...options }: Options & { children: ReactNode }) {
    const parts = usePopup({ ...options, kind })

    return <Context.Provider value={parts}>{children}</Context.Provider>
  }
}

function Trigger({ children, ...props }: JSX.IntrinsicElements['button']) {
  const p = useParts()

  return (
    <Rounded.button
      {...props}
      cornerRadius={props.className?.split(' ').includes(styles.box) ? 6 : 0}
      type="button"
      ref={(node) => {
        p.anchor.current = node
      }}
      id={p.id}
      aria-expanded={p.open}
      aria-haspopup={p.menu ? 'menu' : 'dialog'}
      onClick={(e) => p.change(!p.open, 'trigger-press', e.nativeEvent)}
      onKeyDown={(e) => {
        if (p.menu && e.key === 'ArrowDown') {
          e.preventDefault()
          p.change(true, 'trigger-press', e.nativeEvent)
        }
      }}
    >
      {children}
    </Rounded.button>
  )
}

function ContextTrigger({ children }: { children: ReactNode }) {
  const p = useParts()
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  function cancel() {
    clearTimeout(timer.current)
  }

  useEffect(() => cancel, [])

  function show(x: number, y: number) {
    cancel()
    p.point.current = x || y ? { x, y } : null
    p.change(true, 'trigger-press')
  }

  return (
    <span
      id={p.id}
      ref={(node) => {
        p.anchor.current = node
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        show(e.clientX, e.clientY)
      }}
      onKeyDown={(e) => {
        if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          e.preventDefault()
          show(0, 0)
        }
      }}
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse') {
          const { clientX, clientY } = e

          timer.current = setTimeout(() => show(clientX, clientY), 500)
        }
      }}
      onPointerMove={cancel}
      onPointerUp={cancel}
      onPointerCancel={cancel}
    >
      {children}
    </span>
  )
}

function PreviewTrigger({
  render,
  openOnHover = true,
  delay = 350,
  closeDelay = 150,
}: {
  render: ReactNode
  openOnHover?: boolean
  delay?: number
  closeDelay?: number
}) {
  const p = useParts()

  return (
    <span
      ref={(node) => {
        p.anchor.current = node
      }}
      id={p.id}
      aria-describedby={p.open ? p.id + '-preview' : undefined}
      onPointerEnter={() => {
        if (openOnHover) {
          p.schedule(true, delay)
        }
      }}
      onPointerLeave={() => p.schedule(false, closeDelay)}
      onFocus={() => {
        if (openOnHover) {
          p.change(true, 'trigger-hover')
        }
      }}
      onBlur={() => p.schedule(false, closeDelay)}
      onKeyDown={(e) => {
        if (p.open && e.key === 'Escape') {
          e.preventDefault()
          p.change(false, 'escape-key')
        }
      }}
    >
      {render}
    </span>
  )
}

type Placement = Pick<ComponentProps<typeof Popover.Popup>, 'side' | 'align' | 'sideOffset'>
function Popup({
  motion,
  side = 'bottom',
  align = 'center',
  sideOffset = 6,
  className,
  children,
  'aria-label': label,
}: Placement & {
  motion?: PresentationMotion
  children: ReactNode
  className?: string
  'aria-label'?: string
}) {
  const p = useParts()
  const presence = usePresentation(p.open, motion)
  const ref = useModalSurface(p.open && p.sheet)
  const emptyAnchor = useRef<HTMLElement>(null)
  const origin = useAnchorOrigin(presence.scaleFromAnchor && !p.sheet ? p.anchor : emptyAnchor, ref)
  const [position, setPosition] = useState({ left: 0, top: 0 })

  useLayoutEffect(() => {
    const node = ref.current
    const anchor = p.anchor.current

    if (!p.open || !node || !anchor || p.sheet) {
      return
    }

    const place = () => {
      const rect = anchor.getBoundingClientRect()
      const point = p.point.current
      const x = point?.x ?? rect.left,
        y = point?.y ?? rect.top

      const w = point ? 0 : rect.width,
        h = point ? 0 : rect.height

      const size = node.getBoundingClientRect()
      const vertical = side === 'top' || side === 'bottom'
      const offset = align === 'center' ? 0.5 : align === 'end' ? 1 : 0
      const start = vertical ? y : x,
        end = start + (vertical ? h : w)

      const length = vertical ? size.height : size.width
      const limit = vertical ? p.height : p.width
      const before = side === 'top' || side === 'inline-start'
      const flip =
        (before ? start : limit - end) < length + sideOffset &&
        (before ? limit - end : start) > (before ? start : limit - end)

      const main = before !== flip ? start - length - sideOffset : end + sideOffset
      const left = Math.max(
        4,
        Math.min(p.width - size.width - 4, vertical ? x + (w - size.width) * offset : main),
      )

      const top = Math.max(
        4,
        Math.min(p.height - size.height - 4, vertical ? main : y + (h - size.height) * offset),
      )

      setPosition({ left, top })
    }

    place()

    const frame = requestAnimationFrame(place)

    window.addEventListener?.('scroll', place, true)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener?.('scroll', place, true)
    }
  }, [p.open, p.width, p.height, p.sheet, side, align, sideOffset])

  if (!presence.mounted) {
    return null
  }

  return (
    <>
      {!p.preview && (
        <div
          aria-hidden
          motion={presence.backdrop}
          style={!p.open ? { pointerEvents: 'none' } : undefined}
          data-modal-backdrop
          className={cx(styles.backdrop, !p.sheet && styles.clearBackdrop)}
          onClick={(e) => p.change(false, 'outside-press', e.nativeEvent)}
        />
      )}
      <Focus.Scope
        ref={ref}
        render={(part) => (
          <Rounded.div
            {...part}
            topCornersOnly={p.sheet}
            cornerRadius={className?.split(' ').includes(styles.surface) ? undefined : 0}
            motion={presence.surface}
          />
        )}
        inert={!p.open || undefined}
        aria-hidden={!p.open || undefined}
        id={p.preview ? p.id + '-preview' : undefined}
        role={p.menu ? 'menu' : p.kind === 'tooltip' ? 'tooltip' : 'dialog'}
        aria-label={label}
        aria-labelledby={
          label
            ? undefined
            : p.kind === 'popover' && !p.preview
              ? p.id + '-title'
              : p.menu
                ? p.id
                : undefined
        }
        aria-modal={(p.sheet && p.open) || undefined}
        contain={p.open && p.sheet}
        restore={!p.preview}
        autoFocus={!p.preview}
        className={cx(styles.popup, p.sheet && styles.sheetSurface, className)}
        style={
          p.sheet
            ? undefined
            : presence.scaleFromAnchor
              ? { ...position, transformOrigin: origin }
              : position
        }
        onPointerEnter={() => {
          if (p.preview) {
            p.clear()
          }
        }}
        onPointerLeave={() => {
          if (p.preview) {
            p.schedule(false, 150)
          }
        }}
        onFocus={() => {
          if (p.preview) {
            p.clear()
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            p.schedule(false, 100)
          }
        }}
        onKeyDown={(e) => {
          if (e.defaultPrevented) {
            return
          }

          if (e.key === 'Escape') {
            e.preventDefault()
            p.change(false, 'escape-key', e.nativeEvent)
            return
          }

          if (!p.menu || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
            return
          }

          e.preventDefault()

          const items = Array.from(p.items.current)

          const i = items.indexOf(e.target as HTMLElement)

          items[
            e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? items.length - 1
                : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
          ]?.focus()
        }}
      >
        {children}
      </Focus.Scope>
    </>
  )
}

function Item({ onClick, disabled, ...props }: JSX.IntrinsicElements['button']) {
  const p = useParts()

  return (
    <Rounded.button
      {...props}
      cornerRadius={props.className?.split(' ').includes(styles.menuItem) ? 6 : 0}
      type="button"
      role="menuitem"
      ref={(node) => {
        if (!node || disabled) {
          return
        }

        p.items.current.add(node)
        return () => {
          p.items.current.delete(node)
        }
      }}
      disabled={disabled}
      data-disabled={disabled || undefined}
      onClick={(e) => {
        onClick?.(e)
        if (!e.defaultPrevented) {
          p.change(false, 'close-press', e.nativeEvent)
        }
      }}
    />
  )
}

function Title(props: JSX.IntrinsicElements['div']) {
  const p = useParts()

  return <div {...props} id={p.id + '-title'} />
}

function Viewport({ children }: { children: ReactNode }) {
  return <>{children}</>
}

export const Menu = { Root: root('menu'), Trigger, Popup, Item }
export const ContextMenu = { Root: root('context'), Trigger: ContextTrigger, Popup }
export const PopoverParts = { Root: root('popover'), Trigger, Popup, Title, Viewport }
export const Preview = { Root: root('tooltip'), Trigger: PreviewTrigger, Popup, Viewport }
