import { Rounded } from 'onyxia/polish/corners.js'
import { AutoSize } from 'onyxia/polish/transitions.js'
import { useDragDismiss } from 'onyxia/polish/drag.js'
import { useValue, Values } from 'one/values'
import { usePresentation, type PresentationMotion } from 'onyxia/controls/motion.js'
import { useSheetDrag } from 'onyxia/controls/sheet-drag.js'
import {
  type MouseEvent as ReactMouseEvent,
  useSyncExternalStore,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
} from 'react'

import {
  createToaster,
  type Toast,
  type Toaster,
  type ToastActionDetails,
} from 'onyxia/controls/toaster.js'

import { useWindowSize } from 'one'
import { Focus, type Dialog as OneDialog, type Popover as PopoverType } from 'one/ui'
import { useDialogSurface } from 'onyxia/controls/modal.js'
import {
  changeDetails,
  ContextMenu as ContextParts,
  Menu as MenuParts,
  PopoverParts,
  Preview,
} from 'onyxia/controls/popup.js'

import type { ComponentProps, ReactNode } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'

/** A modal presentation with app-controlled styling on every host. */
export type DialogProps = Omit<
  ComponentProps<typeof OneDialog.Root>,
  'children' | 'open' | 'onOpenChange' | 'presentation'
> & {
  /** Controlled visibility. */
  open?: boolean
  /** Initial visibility when uncontrolled. */
  defaultOpen?: boolean
  /** Receives a visibility change request. */
  onOpenChange?: ComponentProps<typeof OneDialog.Root>['onOpenChange']
  /** Animate changes to the intrinsic height of the content. */
  animateSize?: boolean
  /** Request selection feedback when a drag crosses a snap or dismissal threshold. */
  snapHaptics?: boolean
  /** Preferred way to present the surface. */
  presentation?: 'dialog' | 'sheet' | 'adaptive'
  /** Visible label of the button that opens the dialog. Omit for programmatic opening. */
  trigger?: string
  /** Accessible title of the dialog. */
  title: string
  /** Accessible description beneath the title. */
  description?: string
  /** Content displayed inside the dialog. */
  children?: ReactNode
  /** Label of the default close button. Pass null to supply your own close action. */
  closeLabel?: string | null
  /** Bind One values to the surface and backdrop. */
  motion?: PresentationMotion
  /** Extra CSS class on the popup surface. */
  className?: string
}

function DialogPanel({
  animateSize,
  snapHaptics,
  motion,
  trigger,
  title,
  description,
  children,
  closeLabel = 'Close',
  className,
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  onOpenChangeComplete,
  presentation,
  modal = true,
  initialFocus,
  snapPoints = [],
  defaultSnapPoint,
  inset,
  alert = false,
}: DialogProps & { alert?: boolean }) {
  const [inner, setInner] = useState(defaultOpen)
  const open = controlled ?? inner
  const { width, height } = useWindowSize()
  const sheet = presentation === 'sheet' || (presentation === 'adaptive' && width < 600)
  const { surface, top, keyboard } = useDialogSurface(open, modal)
  const id = useId()
  const presence = usePresentation(open, motion, onOpenChangeComplete)
  const pixels = (n: number) => Math.min(height * 0.9, n <= 1 ? n * height : n)
  const points = snapPoints
    .filter((n) => Number.isFinite(n) && n > 0)
    .map(pixels)
    .sort((a, b) => a - b)

  const [snap, setSnap] = useState<number>()
  const initial = defaultSnapPoint == null ? points.at(-1) : pixels(defaultSnapPoint)
  const current = snap ?? initial

  useEffect(() => {
    if (!open) {
      setSnap(undefined)
    }

    if (open && initialFocus === 'popup') {
      surface.current?.focus()
    }
  }, [open, initialFocus])

  function request(
    next: boolean,
    reason: Parameters<NonNullable<DialogProps['onOpenChange']>>[1]['reason'],
    event?: Event,
  ) {
    const details = changeDetails(reason, event)

    onOpenChange?.(next, details)
    if (!details.canceled) {
      setInner(next)
    }
  }

  const sheetDrag = useSheetDrag({
    enabled: sheet && open && top,
    haptics: snapHaptics,
    surface,
    presence,
    current,
    points,
    onSnap: setSnap,
    dismiss: () => request(false, 'swipe'),
  })

  const edges = typeof inset === 'object' ? inset : { bottom: inset, right: inset, left: inset }

  return (
    <>
      {trigger && (
        <Rounded.button
          type="button"
          className={styles.box}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(e) => request(true, 'trigger-press', e.nativeEvent)}
        >
          {trigger}
        </Rounded.button>
      )}
      {presence.mounted && (
        <>
          {modal && (
            <div
              aria-hidden
              motion={
                sheet && presence.backdrop?.opacity === presence.openProgress
                  ? { ...presence.backdrop, opacity: sheetDrag.backdropOpacity }
                  : presence.backdrop
              }
              style={!open ? { pointerEvents: 'none' } : undefined}
              data-modal-backdrop
              className={styles.backdrop}
              onClick={(e) => {
                if (top && !alert) {
                  request(false, 'outside-press', e.nativeEvent)
                }
              }}
            />
          )}
          <div
            className={styles.dialogViewport}
            motion={{ bottom: keyboard }}
            aria-hidden={!open || undefined}
            inert={!open || undefined}
          >
            <Focus.Scope
              ref={sheet ? sheetDrag.ref : surface}
              contain={top && modal && open}
              render={(part) => (
                <Rounded.div
                  {...part}
                  topCornersOnly={sheet}
                  motion={!top ? undefined : sheet ? sheetDrag.motion : presence.surface}
                />
              )}
              restore
              autoFocus={initialFocus !== 'popup'}
              role={alert ? 'alertdialog' : 'dialog'}
              aria-modal={top && open && modal}
              aria-labelledby={id}
              aria-describedby={description ? id + '-description' : undefined}
              tabIndex={-1}
              className={cx(
                styles.surface,
                sheet ? styles.sheetSurface : styles.dialogSurface,
                className,
              )}
              style={
                sheet
                  ? { height: current, left: edges.left, right: edges.right, bottom: edges.bottom }
                  : undefined
              }
              onKeyDown={(e) => {
                if (top && e.key === 'Escape' && !e.defaultPrevented) {
                  e.preventDefault()
                  request(false, 'escape-key', e.nativeEvent)
                }
              }}
            >
              <div className={styles.surfaceTitle} id={id}>
                {title}
              </div>
              {description && (
                <div id={id + '-description'} className={styles.help}>
                  {description}
                </div>
              )}
              {animateSize ? (
                <AutoSize duration={motion === false ? 0 : undefined}>{children}</AutoSize>
              ) : (
                children
              )}
              {closeLabel != null && (
                <Rounded.button
                  type="button"
                  className={styles.box}
                  onClick={(e) => request(false, 'close-press', e.nativeEvent)}
                >
                  {closeLabel}
                </Rounded.button>
              )}
            </Focus.Scope>
          </div>
        </>
      )}
    </>
  )
}

/**
 * A CSS-styled dialog with focus containment and dismissal.
 *
 * @featured
 */
export function Dialog(props: DialogProps) {
  return <DialogPanel {...props} />
}

/**
 * A bottom sheet with the dialog panel's theme and draggable snap points.
 *
 * @featured
 */
export function BottomSheet(props: Omit<DialogProps, 'presentation'>) {
  return <Dialog {...props} presentation="sheet" />
}

/** Content and positioning for a themed popover. */
export type PopoverProps = Pick<
  ComponentProps<typeof PopoverType.Root>,
  'open' | 'onOpenChange' | 'presentation'
> & {
  /** Initial visibility when uncontrolled. */
  defaultOpen?: boolean
  /** Visible label of the opening button. */
  trigger: string
  /** Accessible title of the popover. */
  title: string
  /** Content displayed in the popover. */
  children?: ReactNode
  /** Preferred side of the trigger, relative to its bounds. */
  side?: ComponentProps<typeof PopoverType.Popup>['side']
  /** Bind One values to the surface and backdrop. */
  motion?: PresentationMotion
  /** Extra CSS class on the popup surface. */
  className?: string
}

/** A themed anchored panel rendered in the app. */
export function Popover({
  motion,
  trigger,
  title,
  side,
  className,
  children,
  defaultOpen = false,
  ...props
}: PopoverProps) {
  const [inner, setInner] = useState(defaultOpen)

  return (
    <PopoverParts.Root
      {...props}
      open={props.open ?? inner}
      onOpenChange={(next, details) => {
        props.onOpenChange?.(next, details)
        if (!details.canceled) {
          setInner(next)
        }
      }}
    >
      <PopoverParts.Trigger className={styles.box}>{trigger}</PopoverParts.Trigger>
      <PopoverParts.Viewport>
        <PopoverParts.Popup motion={motion} side={side} className={cx(styles.surface, className)}>
          <PopoverParts.Title className={styles.surfaceTitle}>{title}</PopoverParts.Title>
          {children}
        </PopoverParts.Popup>
      </PopoverParts.Viewport>
    </PopoverParts.Root>
  )
}

/** Props for the themed parts of a dropdown command menu. */
export type MenuProps = {
  /** Label of the dropdown trigger. */
  trigger: string
  /** Supply Onyxia MenuItem children. */
  children: ReactNode
  /** Bind One values to the menu. */
  motion?: PresentationMotion
  /** Extra CSS class on the menu surface. */
  className?: string
}

/**
 * A command menu whose trigger and shared popup take the controls theme.
 *
 * @featured
 */
export function DropdownMenu({ motion, trigger, children, className }: MenuProps) {
  return (
    <MenuParts.Root>
      <MenuParts.Trigger className={styles.box}>{trigger}</MenuParts.Trigger>
      <MenuParts.Popup
        motion={motion}
        side="bottom"
        align="start"
        className={cx(styles.surface, styles.menu, className)}
      >
        {children}
      </MenuParts.Popup>
    </MenuParts.Root>
  )
}

/**
 * Right-click or long-press command menu with themed shared menu parts.
 *
 * @featured
 */
export function ContextMenu({
  motion,
  trigger,
  children,
  className,
}: Omit<MenuProps, 'trigger'> & {
  /** Content on which the context gesture is recognized. */
  trigger: ReactNode
}) {
  return (
    <ContextParts.Root>
      <ContextParts.Trigger>{trigger}</ContextParts.Trigger>
      <ContextParts.Popup motion={motion} className={cx(styles.surface, styles.menu, className)}>
        {children}
      </ContextParts.Popup>
    </ContextParts.Root>
  )
}

/** A menu action. */
export function MenuItem({
  children,
  disabled,
  onClick,
  className,
}: {
  /** Visible title of the action. */
  children: string
  /** Unavailable action. */
  disabled?: boolean
  /** Handler invoked when the action is chosen. */
  onClick: () => void
  /** Extra CSS class on the menu item. */
  className?: string
}) {
  return (
    <MenuParts.Item
      className={cx(styles.menuItem, className)}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </MenuParts.Item>
  )
}

/**
 * A CSS-styled tooltip shown on hover or focus.
 *
 * @featured
 */
export function Tooltip({
  motion,
  text,
  children,
  className,
}: {
  /** Plain text used by the rendered bubble. */
  text: string
  /** A focusable trigger element. */
  children: ReactNode
  /** Bind One values to the tooltip. */
  motion?: PresentationMotion
  /** Extra CSS class on the tooltip popup. */
  className?: string
}) {
  return (
    <Preview.Root>
      <Preview.Trigger render={children} />
      <Preview.Viewport>
        <Preview.Popup motion={motion} className={cx(styles.surface, styles.tooltip, className)}>
          {text}
        </Preview.Popup>
      </Preview.Viewport>
    </Preview.Root>
  )
}

export { createToaster }
export type { Toaster }

/** Props for an Onyxia-styled toast region. */
export type ToastViewportProps<Content = ReactNode> = {
  /** The queue displayed by this viewport. */
  toaster: Toaster<Content>
  /** The edge of the viewport where notifications appear. */
  side?: 'top' | 'bottom'
  /** Alignment along the selected edge. */
  align?: 'start' | 'center' | 'end'
  /** Swipe direction for dismissible notifications. Defaults to the nearest side, or right when centered. */
  swipe?: 'left' | 'right' | false
  /** Maximum number of visible notifications. */
  maxVisible?: number
  /** Bind One values separately for each visible notification. */
  motion?: PresentationMotion
  /** Extra CSS class on the viewport. */
  className?: string
}

function ToastItem<Content>({
  swipe,
  motion,
  visible,
  remove,
  toaster,
  toast,
}: {
  toaster: Toaster<Content>
  visible: boolean
  remove: () => void
  motion?: PresentationMotion
  swipe: NonNullable<ToastViewportProps['swipe']>
  toast: Toast<Content>
}) {
  const presence = usePresentation(visible, motion, (open) => {
    if (!open) {
      remove()
    }
  })

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const started = useRef(0)
  const remaining = useRef(toast.duration)
  const pauseReasons = useRef(new Set<string>())
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)

  const drag = useDragDismiss({
    direction: swipe || 'right',
    disabled: !swipe || toast.dismissible === false || pending,
    onDismiss: () => toaster.dismiss(toast.id),
  })

  useEffect(() => {
    if (drag.dragging) {
      pause('drag')
    } else if (visible && pauseReasons.current.has('drag')) {
      resume('drag')
    }
  }, [drag.dragging, visible])

  // Measure the stationary list item, then animate its child from the previous
  // screen position. Retarget in-flight movement when the queue changes again.
  const row = useRef<HTMLLIElement>(null)
  const previous = useRef<number | undefined>(undefined)
  const shift = useValue(0)

  useLayoutEffect(() => {
    const top = row.current?.getBoundingClientRect().top

    if (top == null) {
      return
    }

    const delta = (previous.current ?? top) - top

    previous.current = top
    if (motion === false || !presence.policy.amount) {
      shift.set(0)
      return
    }

    if (delta) {
      shift.set(shift.get() + delta)
      void shift.setSource(Values.spring(0, presence.policy.spring))
    }
  })

  useEffect(() => () => shift.stopAnimation(), [shift])

  function stopTimer() {
    if (!timer.current) {
      return
    }

    clearTimeout(timer.current)
    timer.current = undefined
    remaining.current = Math.max(0, remaining.current - (Date.now() - started.current))
  }

  function startTimer() {
    if (
      timer.current ||
      pauseReasons.current.size > 0 ||
      pendingRef.current ||
      !Number.isFinite(remaining.current)
    ) {
      return
    }

    started.current = Date.now()
    timer.current = setTimeout(() => toaster.dismiss(toast.id), remaining.current)
  }

  function pause(reason: string) {
    pauseReasons.current.add(reason)
    stopTimer()
  }

  function resume(reason: string) {
    pauseReasons.current.delete(reason)
    startTimer()
  }

  useEffect(() => {
    if (!visible) {
      return
    }

    remaining.current = toast.duration
    startTimer()
    return stopTimer
  }, [visible, toast.duration, toast.id, toast.version, toaster])

  async function runAction(event: ReactMouseEvent<HTMLElement>) {
    const action = toast.action

    if (!action || pendingRef.current) {
      return
    }

    pause('action')
    pendingRef.current = true
    setPending(true)
    try {
      const result = action.onAction?.(event.nativeEvent, {
        source: event.detail === 0 ? 'keyboard' : 'mouse',
      } satisfies ToastActionDetails)

      if (result && typeof (result as PromiseLike<unknown>).then === 'function') {
        await result
      }

      if (action.dismiss !== false) {
        toaster.dismiss(toast.id)
      }
    } catch {
      // A rejected action keeps its toast open so the user can try again.
    } finally {
      pendingRef.current = false
      setPending(false)
      resume('action')
    }
  }

  return (
    <li
      ref={row}
      motion={presence.surface}
      inert={!visible || undefined}
      aria-hidden={!visible || undefined}
      className={styles.toastItem}
      role={toast.type === 'error' ? 'alert' : 'status'}
      aria-live={toast.priority}
      aria-busy={pending || undefined}
      data-type={toast.type}
      onPointerEnter={() => pause('pointer')}
      onPointerLeave={() => resume('pointer')}
      onFocusCapture={() => pause('focus')}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          resume('focus')
        }
      }}
    >
      <div ref={drag.ref} motion={{ ...drag.motion, translateY: shift }}>
        <Rounded.div className={styles.surface} ref={drag.gesture}>
          <div>
            {toast.title != null && (
              <div className={styles.surfaceTitle}>{toast.title as ReactNode}</div>
            )}
            {toast.description != null && (
              <div className={styles.help}>{toast.description as ReactNode}</div>
            )}
          </div>
          {toast.action && (
            <Rounded.button
              type="button"
              className={styles.box}
              disabled={pending}
              onClick={runAction}
            >
              {toast.action.label as ReactNode}
            </Rounded.button>
          )}
          {toast.cancel && (
            <Rounded.button
              type="button"
              className={styles.box}
              onClick={(event) => {
                toast.cancel?.onCancel?.(event.nativeEvent, {
                  source: event.detail === 0 ? 'keyboard' : 'mouse',
                })

                toaster.dismiss(toast.id)
              }}
            >
              {toast.cancel.label as ReactNode}
            </Rounded.button>
          )}
          {toast.dismissible !== false && (
            <Rounded.button
              type="button"
              className={styles.box}
              aria-label="Dismiss notification"
              onClick={() => toaster.dismiss(toast.id)}
            >
              Dismiss
            </Rounded.button>
          )}
        </Rounded.div>
      </div>
    </li>
  )
}

/** A toast viewport that renders Onyxia-styled custom notifications. */
export function ToastViewport<Content = ReactNode>({
  motion,
  toaster,
  side = 'bottom',
  align = 'end',
  swipe = align === 'start' ? 'left' : 'right',
  maxVisible = 3,
  className,
}: ToastViewportProps<Content>) {
  const toasts = useSyncExternalStore(toaster.subscribe, toaster.toasts, toaster.toasts)

  const visibleToasts = toasts.slice(0, Math.max(0, Math.floor(maxVisible)))

  const [kept, setKept] = useState(visibleToasts)
  const exiting = kept.filter((t) => !visibleToasts.some((next) => next.id === t.id))
  const rendered = [...visibleToasts, ...exiting]

  if (visibleToasts.some((t, i) => kept[i] !== t)) {
    setKept(rendered)
  }

  return (
    <section
      className={cx(styles.toastViewport, className)}
      data-side={side}
      data-align={align}
      aria-label={visibleToasts.length > 0 ? 'Notifications' : undefined}
    >
      <ol>
        {rendered.map((toast) => (
          <ToastItem
            swipe={swipe}
            visible={!exiting.includes(toast)}
            remove={() => setKept((old) => old.filter((t) => t.id !== toast.id))}
            motion={motion}
            key={toast.id}
            toaster={toaster}
            toast={toast}
          />
        ))}
      </ol>
    </section>
  )
}

/**
 * An explicit confirmation with an app-styled card.
 *
 * @featured
 */
export function AlertDialog({
  motion,
  open,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
  cancelLabel = 'Cancel',
  destructive,
  className,
}: {
  /** Whether the confirmation is open. */
  open: boolean
  /** Receives an open or close request. */
  onOpenChange: (open: boolean) => void
  /** Label of the opening button. */
  trigger?: string
  /** Question or title of the alert. */
  title: string
  /** Explanatory message. */
  description?: string
  /** Label of the confirmation action. */
  confirmLabel: string
  /** Runs when the user confirms. */
  onConfirm: () => void
  /** Label of the cancellation action. */
  cancelLabel?: string
  /** Marks the confirmation as destructive in the shared style. */
  destructive?: boolean
  /** Bind One values to the confirmation and backdrop. */
  motion?: PresentationMotion
  /** Extra CSS class on the confirmation surface. */
  className?: string
}) {
  return (
    <DialogPanel
      motion={motion}
      alert
      open={open}
      onOpenChange={onOpenChange}
      trigger={trigger}
      title={title}
      description={description}
      className={className}
      closeLabel={null}
    >
      <div className={styles.actions}>
        <Rounded.button type="button" className={styles.box} onClick={() => onOpenChange(false)}>
          {cancelLabel}
        </Rounded.button>
        <Rounded.button
          type="button"
          className={styles.box}
          data-destructive={destructive || undefined}
          onClick={() => {
            onConfirm()
            onOpenChange(false)
          }}
        >
          {confirmLabel}
        </Rounded.button>
      </div>
    </DialogPanel>
  )
}
