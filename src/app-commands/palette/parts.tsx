import { Rounded } from 'onyxia/polish/corners.js'
import { useWindowSize } from 'one'
import { usePresentation } from 'onyxia/controls/motion.js'
import { useSheetDrag } from 'onyxia/controls/sheet-drag.js'
import styles from './palette.module.css'
import { useDialogSurface } from 'onyxia/controls/modal.js'
import { Focus, type Dialog } from 'one/ui'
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

import type { JSX } from 'one/jsx'

export type DialogOptions = {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: ComponentProps<typeof Dialog.Root>['onOpenChange']
}

export function createDialogController() {
  return { open() {}, close() {} }
}

type Controller = ReturnType<typeof createDialogController>
const DialogContext = createContext<Controller | null>(null)

export function usePaletteDialog({
  controller,
  open,
  defaultOpen = false,
  onOpenChange,
}: DialogOptions & { controller?: Controller }) {
  const [inner, setInner] = useState(defaultOpen)
  const [local] = useState(createDialogController)
  const actions = controller ?? local
  const change: NonNullable<DialogOptions['onOpenChange']> = (next, details) => {
    onOpenChange?.(next, details)
    if (!details.canceled) {
      setInner(next)
    }
  }

  function request(next: boolean, reason?: 'swipe') {
    let canceled = false

    change(next, {
      reason: next ? 'trigger-press' : (reason ?? 'close-press'),
      event: undefined,
      cancel() {
        canceled = true
      },
      get canceled() {
        return canceled
      },
    })
  }

  useLayoutEffect(() => {
    actions.open = () => request(true)
    actions.close = () => request(false)
    return () => {
      actions.open = actions.close = () => {}
    }
  })

  return { actions, open: open ?? inner, title: useId(), swipe: () => request(false, 'swipe') }
}

function Root({
  dialog,
  children,
}: {
  dialog: ReturnType<typeof usePaletteDialog>
  children: ReactNode
}) {
  const { actions } = dialog

  return (
    <DialogContext.Provider value={actions}>
      <OpenContext.Provider value={dialog}>{children}</OpenContext.Provider>
    </DialogContext.Provider>
  )
}

function Trigger(props: JSX.IntrinsicElements['button']) {
  const dialog = useContext(DialogContext)

  return (
    <button
      type="button"
      {...props}
      aria-haspopup="dialog"
      aria-expanded={useContext(OpenContext).open}
      onClick={(e) => {
        props.onClick?.(e)
        if (!e.defaultPrevented) {
          dialog?.open()
        }
      }}
    />
  )
}

function FocusedPopup({
  initialFocus,
  ...props
}: ComponentProps<typeof Focus.Scope> & { initialFocus?: () => HTMLElement | null }) {
  useEffect(() => {
    initialFocus?.()?.focus()
  }, [])

  const dialog = useContext(DialogContext)
  const { title, swipe } = useContext(OpenContext)
  const { surface, top, keyboard } = useDialogSurface(true)
  const compact = useWindowSize().width < 600
  const presence = usePresentation(true, false)
  const drag = useSheetDrag({
    surface,
    enabled: compact && top,
    presence,
    points: [],
    onSnap: () => {},
    dismiss: swipe,
  })

  return (
    <div className={styles.viewport} motion={{ bottom: keyboard }}>
      <Focus.Scope
        ref={compact ? drag.ref : surface}
        render={(part) => (
          <Rounded.div
            cornerRadius={
              typeof props.className === 'string' &&
              props.className.split(' ').includes(styles.content)
                ? 6
                : 0
            }
            {...part}
            motion={compact && top ? drag.motion : undefined}
          />
        )}
        contain={top}
        restore
        autoFocus
        role="dialog"
        aria-modal={top}
        aria-labelledby={props['aria-label'] ? undefined : title}
        {...props}
        onKeyDown={(event) => {
          props.onKeyDown?.(event)
          if (top && event.key === 'Escape' && !event.defaultPrevented) {
            event.preventDefault()
            dialog?.close()
          }
        }}
      />
    </div>
  )
}

function Content(props: ComponentProps<typeof FocusedPopup>) {
  return useContext(OpenContext).open ? <FocusedPopup {...props} /> : null
}

function Backdrop(props: JSX.IntrinsicElements['div']) {
  const dialog = useContext(DialogContext)

  return useContext(OpenContext).open ? (
    <div
      {...props}
      data-modal-backdrop
      aria-hidden
      onClick={(e) => {
        props.onClick?.(e)
        if (!e.defaultPrevented) {
          dialog?.close()
        }
      }}
    />
  ) : null
}

function Title(props: JSX.IntrinsicElements['h2']) {
  return <h2 {...props} id={useContext(OpenContext).title} />
}

function Close(props: JSX.IntrinsicElements['button']) {
  const dialog = useContext(DialogContext)

  return (
    <button
      type="button"
      {...props}
      onClick={(e) => {
        props.onClick?.(e)
        if (!e.defaultPrevented) {
          dialog?.close()
        }
      }}
    />
  )
}

export const OpenContext = createContext({ open: false, title: '', swipe() {} })

export const dialogParts = { Root, Trigger, Content, Backdrop, Title, Close }
