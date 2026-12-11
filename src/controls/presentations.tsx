import { alertDialog, dialog } from '@ui-sdk/core/dialog'
import { menu } from '@ui-sdk/core/menu'
import { popover } from '@ui-sdk/core/popover'
import {
  createToaster,
  type Toast,
  type ToastActionDetails,
  type Toaster,
} from '@ui-sdk/core/toast'

import { tooltip } from '@ui-sdk/core/tooltip'
import {
  type ComponentProps,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useId,
  useSyncExternalStore,
  useEffect,
  useRef,
  useState,
} from 'react'

import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
import styles from './controls.module.css'

const DialogParts = createParts(dialog, {
  trigger: 'button',
  backdrop: 'div',
  viewport: 'div',
  content: 'div',
  title: 'h2',
  description: 'p',
  close: 'button',
})

const PlacedDialogViewport = DialogParts.Viewport as (props: {
  placed: boolean
  className?: string
  children?: ReactNode
}) => ReactNode

const AlertDialogParts = createParts(alertDialog, {
  trigger: 'button',
  backdrop: 'div',
  content: 'div',
  title: 'h2',
  description: 'p',
  close: 'button',
})

const PopoverParts = createParts(popover, {
  trigger: 'button',
  content: 'div',
  title: 'h2',
})

const MenuParts = createParts(menu, {
  trigger: 'button',
  'context-trigger': 'div',
  content: 'div',
  item: 'button',
})

const TooltipParts = createParts(tooltip, {
  trigger: 'button',
  content: 'div',
})

/** A modal presentation with shared dialog behavior and Onyxia-rendered content. */
export type DialogProps = Omit<
  ComponentProps<typeof DialogParts.Root>,
  'children'
> & {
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

function DialogContentFrame({
  trigger,
  title,
  description,
  children,
  closeLabel = 'Close',
  className,
  presentation,
}: Pick<
  DialogProps,
  | 'trigger'
  | 'title'
  | 'description'
  | 'children'
  | 'closeLabel'
  | 'className'
  | 'presentation'
>) {
  const content = (
    <DialogParts.Content
      inline
      className={cx(
        styles.surface,
        styles.dialogSurface,
        presentation === 'sheet' && styles.sheetSurface,
        className,
      )}
    >
      <DialogParts.Title className={styles.surfaceTitle}>
        {title}
      </DialogParts.Title>
      {description && (
        <DialogParts.Description className={styles.help}>
          {description}
        </DialogParts.Description>
      )}
      {children}
      {closeLabel != null && (
        <DialogParts.Close className={styles.box}>
          {closeLabel}
        </DialogParts.Close>
      )}
    </DialogParts.Content>
  )

  return (
    <>
      {trigger && (
        <DialogParts.Trigger className={styles.box}>
          {trigger}
        </DialogParts.Trigger>
      )}
      <DialogParts.Backdrop className={styles.backdrop} />
      {presentation === 'sheet' ? (
        <PlacedDialogViewport placed className={styles.dialogViewport}>
          {content}
        </PlacedDialogViewport>
      ) : (
        content
      )}
    </>
  )
}

/**
 * A themed dialog panel with shared focus management and dismissal.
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
  presentation = 'dialog',
  ...props
}: DialogProps) {
  return (
    <DialogParts.Root {...props} presentation={presentation}>
      <DialogContentFrame
        trigger={trigger}
        title={title}
        description={description}
        closeLabel={closeLabel}
        className={className}
        presentation={presentation}
      >
        {children}
      </DialogContentFrame>
    </DialogParts.Root>
  )
}

/** A custom bottom sheet with Onyxia styling and shared dialog behavior. */
export function BottomSheet({
  trigger,
  title,
  description,
  children,
  closeLabel,
  className,
  ...props
}: Omit<DialogProps, 'presentation'>) {
  return (
    <DialogParts.Root {...props} presentation="sheet">
      <DialogContentFrame
        trigger={trigger}
        title={title}
        description={description}
        closeLabel={closeLabel}
        className={className}
        presentation="sheet"
      >
        {children}
      </DialogContentFrame>
    </DialogParts.Root>
  )
}

/** Content and positioning for a themed popover. */
export type PopoverProps = Pick<
  ComponentProps<typeof PopoverParts.Root>,
  'open' | 'defaultOpen' | 'onOpenChange' | 'modal'
> & {
  /** Visible label of the opening button. */
  trigger: string
  /** Accessible title of the popover. */
  title: string
  /** Content displayed in the popover. */
  children?: ReactNode
  /** Preferred side of the trigger. */
  side?: ComponentProps<typeof PopoverParts.Content>['side']
  /** Extra CSS class on the popup surface. */
  className?: string
}

/** A themed anchored panel using shared popover positioning and focus behavior. */
export function Popover({
  trigger,
  title,
  side,
  className,
  children,
  ...props
}: PopoverProps) {
  return (
    <PopoverParts.Root {...props}>
      <PopoverParts.Trigger className={styles.box}>
        {trigger}
      </PopoverParts.Trigger>
      <PopoverParts.Content
        inline
        side={side}
        className={cx(styles.surface, className)}
      >
        <PopoverParts.Title className={styles.surfaceTitle}>
          {title}
        </PopoverParts.Title>
        {children}
      </PopoverParts.Content>
    </PopoverParts.Root>
  )
}

/** Props for the themed parts of a dropdown command menu. */
export type MenuProps = {
  /** Label of the dropdown trigger. */
  trigger: string
  /** Supply Onyxia MenuItem children. */
  children: ReactNode
  /** Extra CSS class on the menu surface. */
  className?: string
}

/**
 * A command menu whose trigger and popup use Onyxia's shared styles.
 *
 * @featured
 */
export function DropdownMenu({ trigger, children, className }: MenuProps) {
  return (
    <MenuParts.Root>
      <MenuParts.Trigger className={styles.box}>{trigger}</MenuParts.Trigger>
      <MenuParts.Content
        side="bottom"
        align="start"
        className={cx(styles.surface, styles.menu, className)}
      >
        {children}
      </MenuParts.Content>
    </MenuParts.Root>
  )
}

/** Right-click or long-press command menu with shared keyboard behavior. */
export function ContextMenu({
  trigger,
  children,
  className,
}: Omit<MenuProps, 'trigger'> & {
  /** Content on which the context gesture is recognized. */
  trigger: ReactNode
}) {
  return (
    <MenuParts.Root>
      <MenuParts.ContextTrigger>{trigger}</MenuParts.ContextTrigger>
      <MenuParts.Content className={cx(styles.surface, styles.menu, className)}>
        {children}
      </MenuParts.Content>
    </MenuParts.Root>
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
  const value = useId()

  return (
    <MenuParts.Item
      value={value}
      className={cx(styles.menuItem, className)}
      disabled={disabled}
      onSelect={onClick}
    >
      {children}
    </MenuParts.Item>
  )
}

/** Tooltip text displayed beside its trigger on hover and keyboard focus. */
export function Tooltip({
  text,
  children,
  className,
}: {
  /** Plain text shown in the tooltip. */
  text: string
  /** The control that shows the tooltip. */
  children: ComponentProps<typeof TooltipParts.Trigger>['render']
  /** Extra CSS class on the tooltip popup. */
  className?: string
}) {
  return (
    <TooltipParts.Root>
      <TooltipParts.Trigger render={children} />
      <TooltipParts.Content
        className={cx(styles.surface, styles.tooltip, className)}
      >
        {text}
      </TooltipParts.Content>
    </TooltipParts.Root>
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
    remaining.current = Math.max(
      0,
      remaining.current - (Date.now() - started.current),
    )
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
    timer.current = setTimeout(
      () => toaster.dismiss(toast.id),
      remaining.current,
    )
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

      if (
        result &&
        typeof (result as PromiseLike<unknown>).then === 'function'
      ) {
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
        <button
          type="button"
          className={styles.box}
          disabled={pending}
          onClick={runAction}
        >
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
  const toasts = useSyncExternalStore(
    toaster.subscribe,
    toaster.toasts,
    toaster.toasts,
  )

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
 * An explicit confirmation with a custom dialog and shared focus behavior.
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
  onOpenChange: ComponentProps<typeof AlertDialogParts.Root>['onOpenChange']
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
  /** Extra CSS class on the confirmation surface. */
  className?: string
}) {
  return (
    <AlertDialogParts.Root open={open} onOpenChange={onOpenChange}>
      {trigger && (
        <AlertDialogParts.Trigger className={styles.box}>
          {trigger}
        </AlertDialogParts.Trigger>
      )}
      <AlertDialogParts.Backdrop className={styles.backdrop} />
      <AlertDialogParts.Content
        inline
        className={cx(styles.surface, styles.dialogSurface, className)}
      >
        <AlertDialogParts.Title className={styles.surfaceTitle}>
          {title}
        </AlertDialogParts.Title>
        {description && (
          <AlertDialogParts.Description className={styles.help}>
            {description}
          </AlertDialogParts.Description>
        )}
        <div className={styles.actions}>
          <AlertDialogParts.Close className={styles.box}>
            {cancelLabel}
          </AlertDialogParts.Close>
          <AlertDialogParts.Close
            className={styles.box}
            data-destructive={destructive || undefined}
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogParts.Close>
        </div>
      </AlertDialogParts.Content>
    </AlertDialogParts.Root>
  )
}
