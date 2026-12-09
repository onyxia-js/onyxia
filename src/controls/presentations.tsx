import styles from './controls.module.css'
import {
  AlertDialog as OneAlertDialog,
  ContextMenu as OneContextMenu,
  Dialog as OneDialog,
  Menu as OneMenu,
  Popover as OnePopover,
  Sheet,
  Toast,
  Tooltip as OneTooltip,
} from 'one/ui'

import type { ComponentProps, ReactNode } from 'react'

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
}

function DialogContent({
  trigger,
  title,
  description,
  children,
  closeLabel = 'Close',
}: Pick<
  DialogProps,
  'trigger' | 'title' | 'description' | 'children' | 'closeLabel'
>) {
  return (
    <>
      {trigger && (
        <OneDialog.Trigger className={styles['ox-control-box']}>
          {trigger}
        </OneDialog.Trigger>
      )}
      <OneDialog.Viewport>
        <OneDialog.Backdrop />
        <OneDialog.Popup className={styles['ox-control-surface']}>
          <OneDialog.Title className={styles['ox-control-surface-title']}>
            {title}
          </OneDialog.Title>
          {description && (
            <OneDialog.Description className={styles['ox-control-help']}>
              {description}
            </OneDialog.Description>
          )}
          {children}
          {closeLabel != null && (
            <OneDialog.Close className={styles['ox-control-box']}>
              {closeLabel}
            </OneDialog.Close>
          )}
        </OneDialog.Popup>
      </OneDialog.Viewport>
    </>
  )
}

/** A themed dialog panel with One's modality, focus handling and dismissal. */
export function Dialog({
  trigger,
  title,
  description,
  children,
  closeLabel,
  ...props
}: DialogProps) {
  return (
    <OneDialog.Root {...props}>
      <DialogContent
        trigger={trigger}
        title={title}
        description={description}
        closeLabel={closeLabel}
      >
        {children}
      </DialogContent>
    </OneDialog.Root>
  )
}

/** A bottom sheet with the dialog panel's theme and One's snap point props. */
export function BottomSheet({
  trigger,
  title,
  description,
  children,
  closeLabel,
  ...props
}: Omit<DialogProps, 'presentation'>) {
  return (
    <Sheet.Root {...props}>
      <DialogContent
        trigger={trigger}
        title={title}
        description={description}
        closeLabel={closeLabel}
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
}

/** A themed anchored panel using One's platform popover presentation. */
export function Popover({
  trigger,
  title,
  side,
  children,
  ...props
}: PopoverProps) {
  return (
    <OnePopover.Root {...props}>
      <OnePopover.Trigger className={styles['ox-control-box']}>
        {trigger}
      </OnePopover.Trigger>
      <OnePopover.Viewport>
        <OnePopover.Popup side={side} className={styles['ox-control-surface']}>
          <OnePopover.Title className={styles['ox-control-surface-title']}>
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
}

/** A command menu whose trigger and shared popup take the controls theme. */
export function DropdownMenu({ trigger, children }: MenuProps) {
  return (
    <OneMenu.Root>
      <OneMenu.Trigger className={styles['ox-control-box']}>
        {trigger}
      </OneMenu.Trigger>
      <OneMenu.Popup
        side="bottom"
        align="start"
        className={`${styles['ox-control-surface']} ${styles['ox-control-menu']}`}
      >
        {children}
      </OneMenu.Popup>
    </OneMenu.Root>
  )
}

/** Right-click or long-press command menu with themed shared menu parts. */
export function ContextMenu({
  trigger,
  children,
}: Omit<MenuProps, 'trigger'> & {
  /** Content on which the context gesture is recognized. */
  trigger: ReactNode
}) {
  return (
    <OneContextMenu.Root>
      <OneContextMenu.Trigger>{trigger}</OneContextMenu.Trigger>
      <OneContextMenu.Popup
        className={`${styles['ox-control-surface']} ${styles['ox-control-menu']}`}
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
}: {
  /** Visible title of the action. */
  children: string
  /** Unavailable action. */
  disabled?: boolean
  /** Handler invoked when the action is chosen. */
  onClick: () => void
}) {
  return (
    <OneMenu.Item
      className={styles['ox-control-menu-item']}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </OneMenu.Item>
  )
}

/** Tooltip text, styled where One renders the tooltip bubble. */
export function Tooltip({
  text,
  children,
}: {
  /** Plain text used by the rendered bubble and native hints. */
  text: string
  /** A trigger element accepted by One's render prop. */
  children: NonNullable<ComponentProps<typeof OneTooltip.Trigger>['render']>
}) {
  return (
    <OneTooltip.Root>
      <OneTooltip.Trigger render={children} />
      <OneTooltip.Viewport>
        <OneTooltip.Popup
          className={`${styles['ox-control-surface']} ${styles['ox-control-tooltip']}`}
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
          <Toast.Content className={styles['ox-control-surface']}>
            <Toast.Title className={styles['ox-control-surface-title']} />
            <Toast.Description className={styles['ox-control-help']} />
            {toast.actionProps && (
              <Toast.Action className={styles['ox-control-box']} />
            )}
          </Toast.Content>
        )}
      />
    </Toast.Viewport>
  )
}

/** An explicit confirmation with a themed shared card and native system alert where provided. */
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
}) {
  return (
    <OneAlertDialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && (
        <OneAlertDialog.Trigger className={styles['ox-control-box']}>
          {trigger}
        </OneAlertDialog.Trigger>
      )}
      <OneAlertDialog.Viewport>
        <OneAlertDialog.Backdrop />
        <OneAlertDialog.Popup className={styles['ox-control-surface']}>
          <OneAlertDialog.Title className={styles['ox-control-surface-title']}>
            {title}
          </OneAlertDialog.Title>
          {description && (
            <OneAlertDialog.Description className={styles['ox-control-help']}>
              {description}
            </OneAlertDialog.Description>
          )}
          <div className={styles['ox-control-actions']}>
            <OneAlertDialog.Close className={styles['ox-control-box']} cancel>
              {cancelLabel}
            </OneAlertDialog.Close>
            <OneAlertDialog.Close
              className={styles['ox-control-box']}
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
