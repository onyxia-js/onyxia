import {
  AlertDialog as OneAlertDialog,
  ContextMenu as OneContextMenu,
  Dialog as OneDialog,
  Menu as OneMenu,
  Popover as OnePopover,
  Tooltip as OneTooltip,
  Sheet,
  Toast,
} from 'one/ui'

import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../cx/index.js'
import styles from './controls.module.css'

/** A modal presentation with shared content chrome and One's native presentation behavior. */
export type DialogProps = Omit<
  ComponentProps<typeof OneDialog.Root>,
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
      {trigger && (
        <OneDialog.Trigger className={styles.box}>{trigger}</OneDialog.Trigger>
      )}
      <OneDialog.Viewport>
        <OneDialog.Backdrop />
        <OneDialog.Popup className={cx(styles.surface, className)}>
          <OneDialog.Title className={styles.surfaceTitle}>
            {title}
          </OneDialog.Title>
          {description && (
            <OneDialog.Description className={styles.help}>
              {description}
            </OneDialog.Description>
          )}
          {children}
          {closeLabel != null && (
            <OneDialog.Close className={styles.box}>
              {closeLabel}
            </OneDialog.Close>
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
  ...props
}: DialogProps) {
  return (
    <OneDialog.Root {...props}>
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
    <Sheet.Root {...props}>
      <DialogContent
        trigger={trigger}
        title={title}
        description={description}
        closeLabel={closeLabel}
        className={className}
      >
        {children}
      </DialogContent>
    </Sheet.Root>
  )
}

/** Content and positioning for a themed popover. */
export type PopoverProps = Pick<
  ComponentProps<typeof OnePopover.Root>,
  'open' | 'onOpenChange' | 'presentation'
> & {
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
  ...props
}: PopoverProps) {
  return (
    <OnePopover.Root {...props}>
      <OnePopover.Trigger className={styles.box}>{trigger}</OnePopover.Trigger>
      <OnePopover.Viewport>
        <OnePopover.Popup side={side} className={cx(styles.surface, className)}>
          <OnePopover.Title className={styles.surfaceTitle}>
            {title}
          </OnePopover.Title>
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
      <OneContextMenu.Popup
        className={cx(styles.surface, styles.menu, className)}
      >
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
    <OneMenu.Item
      className={cx(styles.menuItem, className)}
      disabled={disabled}
      onClick={onClick}
    >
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
        <OneTooltip.Popup
          className={cx(styles.surface, styles.tooltip, className)}
        >
          {text}
        </OneTooltip.Popup>
      </OneTooltip.Viewport>
    </OneTooltip.Root>
  )
}

/** A themed One toast viewport. Use under One's Toast.Provider and add notifications with its manager. */
export function ToastViewport(
  props: Omit<ComponentProps<typeof Toast.Viewport>, 'children'>,
) {
  return (
    <Toast.Viewport {...props}>
      <Toast.List
        renderItem={({ toast }) => (
          <Toast.Content className={styles.surface}>
            <Toast.Title className={styles.surfaceTitle} />
            <Toast.Description className={styles.help} />
            {toast.actionProps && <Toast.Action className={styles.box} />}
          </Toast.Content>
        )}
      />
    </Toast.Viewport>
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
      {trigger && (
        <OneAlertDialog.Trigger className={styles.box}>
          {trigger}
        </OneAlertDialog.Trigger>
      )}
      <OneAlertDialog.Viewport>
        <OneAlertDialog.Backdrop />
        <OneAlertDialog.Popup className={cx(styles.surface, className)}>
          <OneAlertDialog.Title className={styles.surfaceTitle}>
            {title}
          </OneAlertDialog.Title>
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
