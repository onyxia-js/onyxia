import {
  type MouseEvent as ReactMouseEvent,
  useSyncExternalStore,
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  createToaster,
  type Toast,
  type Toaster,
  type ToastActionDetails,
} from 'onyxia/controls/toaster.js'

import {
  AlertDialog as OneAlertDialog,
  ContextMenu as OneContextMenu,
  Dialog as OneDialog,
  Menu as OneMenu,
  Popover as OnePopover,
  Tooltip as OneTooltip,
} from 'one/ui'

import type { ComponentProps, ReactNode } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'

/** A modal presentation with shared content chrome and One's native presentation behavior. */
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
  /** Extra CSS class on the popup surface. */
  className?: string
}

function DialogContent({
  trigger,
  title,
  description,
  children,
  closeLabel = 'Close',
  className,
}: Pick<
  DialogProps,
  'trigger' | 'title' | 'description' | 'children' | 'closeLabel' | 'className'
>) {
  return (
    <>
      {trigger && <OneDialog.Trigger className={styles.box}>{trigger}</OneDialog.Trigger>}
      <OneDialog.Viewport>
        <OneDialog.Backdrop />
        <OneDialog.Popup className={cx(styles.surface, className)}>
          <OneDialog.Title className={styles.surfaceTitle}>{title}</OneDialog.Title>
          {description && (
            <OneDialog.Description className={styles.help}>{description}</OneDialog.Description>
          )}
          {children}
          {closeLabel != null && (
            <OneDialog.Close className={styles.box}>{closeLabel}</OneDialog.Close>
          )}
        </OneDialog.Popup>
      </OneDialog.Viewport>
    </>
  )
}

/**
 * A themed dialog panel with One's modality, focus handling and dismissal.
 *
 * @featured
 */
export function Dialog({
  trigger,
  title,
  description,
  children,
  closeLabel,
  className,
  open,
  defaultOpen = false,
  onOpenChange,
  presentation,
  ...props
}: DialogProps) {
  const [inner, setInner] = useState(defaultOpen)

  return (
    <OneDialog.Root
      {...props}
      presentation={presentation === 'dialog' ? 'card' : presentation}
      open={open ?? inner}
      onOpenChange={(next, details) => {
        onOpenChange?.(next, details)
        if (!details.canceled) {
          setInner(next)
        }
      }}
    >
      <DialogContent
        trigger={trigger}
        title={title}
        description={description}
        closeLabel={closeLabel}
        className={className}
      >
        {children}
      </DialogContent>
    </OneDialog.Root>
  )
}

/**
 * A bottom sheet with the dialog panel's theme and One's snap point props.
 *
 * @featured
 */
export function BottomSheet(props: Omit<DialogProps, 'presentation'>) {
  return <Dialog {...props} presentation="sheet" />
}

/** Content and positioning for a themed popover. */
export type PopoverProps = Pick<
  ComponentProps<typeof OnePopover.Root>,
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
  /** Preferred side of the trigger, where the platform exposes positioning. */
  side?: ComponentProps<typeof OnePopover.Popup>['side']
  /** Extra CSS class on the popup surface. */
  className?: string
}

/** A themed anchored panel using One's platform popover presentation. */
export function Popover({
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
    <OnePopover.Root
      {...props}
      open={props.open ?? inner}
      onOpenChange={(next, details) => {
        props.onOpenChange?.(next, details)
        if (!details.canceled) {
          setInner(next)
        }
      }}
    >
      <OnePopover.Trigger className={styles.box}>{trigger}</OnePopover.Trigger>
      <OnePopover.Viewport>
        <OnePopover.Popup side={side} className={cx(styles.surface, className)}>
          <OnePopover.Title className={styles.surfaceTitle}>{title}</OnePopover.Title>
          {children}
        </OnePopover.Popup>
      </OnePopover.Viewport>
    </OnePopover.Root>
  )
}

/** Props for the themed parts of a dropdown command menu. */
export type MenuProps = {
  /** Label of the dropdown trigger. */
  trigger: string
  /** Supply One Menu parts or Onyxia MenuItem children. */
  children: ReactNode
  /** Extra CSS class on the menu surface. */
  className?: string
}

/**
 * A command menu whose trigger and shared popup take the controls theme.
 *
 * @featured
 */
export function DropdownMenu({ trigger, children, className }: MenuProps) {
  return (
    <OneMenu.Root>
      <OneMenu.Trigger className={styles.box}>{trigger}</OneMenu.Trigger>
      <OneMenu.Popup
        side="bottom"
        align="start"
        className={cx(styles.surface, styles.menu, className)}
      >
        {children}
      </OneMenu.Popup>
    </OneMenu.Root>
  )
}

/**
 * Right-click or long-press command menu with themed shared menu parts.
 *
 * @featured
 */
export function ContextMenu({
  trigger,
  children,
  className,
}: Omit<MenuProps, 'trigger'> & {
  /** Content on which the context gesture is recognized. */
  trigger: ReactNode
}) {
  return (
    <OneContextMenu.Root>
      <OneContextMenu.Trigger>{trigger}</OneContextMenu.Trigger>
      <OneContextMenu.Popup className={cx(styles.surface, styles.menu, className)}>
        {children}
      </OneContextMenu.Popup>
    </OneContextMenu.Root>
  )
}

/** A menu action. On system menus, One registers its label and handler with the OS. */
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
    <OneMenu.Item className={cx(styles.menuItem, className)} disabled={disabled} onClick={onClick}>
      {children}
    </OneMenu.Item>
  )
}

/**
 * Tooltip text, styled where One renders the tooltip bubble.
 *
 * @featured
 */
export function Tooltip({
  text,
  children,
  className,
}: {
  /** Plain text used by the rendered bubble and native hints. */
  text: string
  /** A trigger element accepted by One's render prop. */
  children: NonNullable<ComponentProps<typeof OneTooltip.Trigger>['render']>
  /** Extra CSS class on the tooltip popup. */
  className?: string
}) {
  return (
    <OneTooltip.Root>
      <OneTooltip.Trigger render={children} />
      <OneTooltip.Viewport>
        <OneTooltip.Popup className={cx(styles.surface, styles.tooltip, className)}>
          {text}
        </OneTooltip.Popup>
      </OneTooltip.Viewport>
    </OneTooltip.Root>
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
  /** Maximum number of visible notifications. */
  maxVisible?: number
  /** Extra CSS class on the viewport. */
  className?: string
}

function ToastItem<Content>({
  toaster,
  toast,
}: {
  toaster: Toaster<Content>
  toast: Toast<Content>
}) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const started = useRef(0)
  const remaining = useRef(toast.duration)
  const pauseReasons = useRef(new Set<string>())
  const pendingRef = useRef(false)
  const [pending, setPending] = useState(false)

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
    remaining.current = toast.duration
    startTimer()
    return stopTimer
  }, [toast.duration, toast.id, toast.version, toaster])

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
      className={cx(styles.surface, styles.toastItem)}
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
      <div>
        {toast.title != null && (
          <div className={styles.surfaceTitle}>{toast.title as ReactNode}</div>
        )}
        {toast.description != null && (
          <div className={styles.help}>{toast.description as ReactNode}</div>
        )}
      </div>
      {toast.action && (
        <button type="button" className={styles.box} disabled={pending} onClick={runAction}>
          {toast.action.label as ReactNode}
        </button>
      )}
      {toast.cancel && (
        <button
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
        </button>
      )}
      {toast.dismissible !== false && (
        <button
          type="button"
          className={styles.box}
          aria-label="Dismiss notification"
          onClick={() => toaster.dismiss(toast.id)}
        >
          Dismiss
        </button>
      )}
    </li>
  )
}

/** A toast viewport that renders Onyxia-styled custom notifications. */
export function ToastViewport<Content = ReactNode>({
  toaster,
  side = 'bottom',
  align = 'end',
  maxVisible = 3,
  className,
}: ToastViewportProps<Content>) {
  const toasts = useSyncExternalStore(toaster.subscribe, toaster.toasts, toaster.toasts)

  const visibleToasts = toasts.slice(0, Math.max(0, Math.floor(maxVisible)))

  return (
    <section
      className={cx(styles.toastViewport, className)}
      data-side={side}
      data-align={align}
      aria-label={visibleToasts.length > 0 ? 'Notifications' : undefined}
    >
      <ol>
        {visibleToasts.map((toast) => (
          <ToastItem key={toast.id} toaster={toaster} toast={toast} />
        ))}
      </ol>
    </section>
  )
}

/**
 * An explicit confirmation with a themed shared card and native system alert where provided.
 *
 * @featured
 */
export function AlertDialog({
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
  /** Marks the confirmation as destructive on native and in the shared style. */
  destructive?: boolean
  /** Extra CSS class on the confirmation surface. */
  className?: string
}) {
  return (
    <OneAlertDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <OneAlertDialog.Trigger className={styles.box}>{trigger}</OneAlertDialog.Trigger>}
      <OneAlertDialog.Viewport>
        <OneAlertDialog.Backdrop />
        <OneAlertDialog.Popup className={cx(styles.surface, className)}>
          <OneAlertDialog.Title className={styles.surfaceTitle}>{title}</OneAlertDialog.Title>
          {description && (
            <OneAlertDialog.Description className={styles.help}>
              {description}
            </OneAlertDialog.Description>
          )}
          <div className={styles.actions}>
            <OneAlertDialog.Close className={styles.box} cancel>
              {cancelLabel}
            </OneAlertDialog.Close>
            <OneAlertDialog.Close
              className={styles.box}
              destructive={destructive}
              data-destructive={destructive || undefined}
              onClick={onConfirm}
            >
              {confirmLabel}
            </OneAlertDialog.Close>
          </div>
        </OneAlertDialog.Popup>
      </OneAlertDialog.Viewport>
    </OneAlertDialog.Root>
  )
}
