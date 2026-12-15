import { useWindowSize } from 'one'
import { usePresentation } from 'onyxia/controls/motion.js'
import { useSheetDrag } from 'onyxia/controls/sheet-drag.js'
import styles from './palette.module.css'
import { useModalSurface, useTopModal, useKeyboardInset } from 'onyxia/controls/modal.js'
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
import { createShortcuts } from 'onyxia/shortcuts/index.js'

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
function Root({
  controller,
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: DialogOptions & { controller?: Controller; children: ReactNode }) {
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

  return (
    <DialogContext.Provider value={actions}>
      <OpenContext.Provider
        value={{ open: open ?? inner, title: useId(), swipe: () => request(false, 'swipe') }}
      >
        {children}
      </OpenContext.Provider>
    </DialogContext.Provider>
  )
}

function useShortcut(sequence: string | undefined, handler: () => void) {
  const latest = useRef(handler)

  useLayoutEffect(() => {
    latest.current = handler
  })

  useEffect(() => {
    if (!sequence || typeof document === 'undefined') {
      return
    }

    const shortcuts = createShortcuts({ target: document })

    shortcuts.bind({ sequence, handler: () => latest.current() })
    return () => shortcuts.dispose()
  }, [sequence])
}

function Trigger({ shortcut, ...props }: JSX.IntrinsicElements['button'] & { shortcut?: string }) {
  const dialog = useContext(DialogContext)

  useShortcut(shortcut, () => dialog?.open())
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
  const surface = useModalSurface(true)
  const top = useTopModal(surface)
  const keyboard = useKeyboardInset(top, surface)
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
        render={(part) => <div {...part} motion={compact && top ? drag.motion : undefined} />}
        contain={top}
        restore
        autoFocus
        role="dialog"
        aria-modal={top}
        aria-labelledby={title}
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

const OpenContext = createContext({ open: false, title: '', swipe() {} })

export const dialogParts = { Root, Trigger, Content, Backdrop, Title, Close }

type Entry = {
  value: string
  label: string
  keywords?: readonly string[]
  disabled?: boolean
  shortcut?: string
}

type SearchState = {
  items: readonly Entry[]
  query: string
  setQuery: (next: string) => void
  active?: string
  highlight: (value: string) => void
  listId: string
  pending?: string
  run: (value: string) => void
}

const Search = createContext<SearchState | null>(null)
function useSearch() {
  const state = useContext(Search)

  if (!state) {
    throw new Error('Palette search parts require Search.Root')
  }

  return state
}

function SearchRoot({
  items,
  onAction,
  children,
  className,
}: {
  items: readonly Entry[]
  onAction: (value: string) => void | Promise<void>
  children: ReactNode
  className?: string
}) {
  const [query, setQuery] = useState('')
  const [highlighted, highlight] = useState<string>()
  const [pending, setPending] = useState<string>()
  const listId = useId()
  const terms = query.toLocaleLowerCase().trim().split(/\s+/)
  const results = items.filter((item) => {
    const haystack = [item.label, item.value, ...(item.keywords ?? [])]
      .join(' ')
      .toLocaleLowerCase()

    return terms.every((term) => haystack.includes(term))
  })

  const enabled = results.filter((item) => !item.disabled)
  const active = enabled.find((item) => item.value === highlighted)?.value ?? enabled[0]?.value
  async function run(value: string) {
    if (pending || !items.some((item) => item.value === value && !item.disabled)) {
      return
    }

    setPending(value)
    try {
      await onAction(value)
    } finally {
      setPending(undefined)
    }
  }

  return (
    <Search.Provider
      value={{
        query,
        setQuery(next) {
          setQuery(next)
          highlight(undefined)
        },
        items: results,
        active,
        highlight,
        listId,
        run,
        pending,
      }}
    >
      <div
        className={className}
        onKeyDown={(event) => {
          if (event.isComposing || !enabled.length) {
            return
          }

          const index = enabled.findIndex((item) => item.value === active)

          if (event.key === 'Enter' && active !== undefined) {
            event.preventDefault()
            void run(active)
            return
          }

          const next =
            event.key === 'ArrowDown' ? index + 1 : event.key === 'ArrowUp' ? index - 1 : undefined

          if (next !== undefined) {
            event.preventDefault()
            highlight(enabled[(next + enabled.length) % enabled.length].value)
          }
        }}
      >
        {children}
      </div>
    </Search.Provider>
  )
}

function Input(props: JSX.IntrinsicElements['input']) {
  const { active, query, setQuery, listId, items } = useSearch()

  return (
    <input
      {...props}
      role="combobox"
      aria-autocomplete="list"
      aria-expanded
      aria-controls={listId}
      aria-activedescendant={
        active === undefined
          ? undefined
          : listId + '-' + items.findIndex((item) => item.value === active)
      }
      value={query}
      onChange={(event) => setQuery(event.currentTarget.value)}
    />
  )
}

type Container = Omit<JSX.IntrinsicElements['div'], 'children'>
function List({
  children,
  ...props
}: Container & { children: ReactNode | ((state: { items: readonly Entry[] }) => ReactNode) }) {
  const { items, listId } = useSearch()

  return (
    <div {...props} id={listId} role="listbox">
      {typeof children === 'function' ? children({ items }) : children}
    </div>
  )
}

const Key = createContext('')
function Item({
  value,
  children,
  disabled,
  label,
  shortcut,
  ...props
}: Container & Entry & { children: ReactNode | ((state: { pending: boolean }) => ReactNode) }) {
  const { active, highlight, run, listId, items, pending } = useSearch()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (active === value) {
      ref.current?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [active, value])

  useShortcut(disabled ? undefined : shortcut, () => run(value))
  return (
    <div
      {...props}
      ref={ref}
      role="option"
      id={listId + '-' + items.findIndex((item) => item.value === value)}
      aria-label={label}
      aria-selected={active === value}
      aria-disabled={disabled}
      data-disabled={disabled || undefined}
      data-highlighted={active === value || undefined}
      onMouseMove={() => {
        if (!disabled) {
          highlight(value)
        }
      }}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (!disabled) {
          run(value)
        }
      }}
    >
      <Key.Provider value={shortcut ?? ''}>
        {typeof children === 'function' ? children({ pending: pending === value }) : children}
      </Key.Provider>
    </div>
  )
}

function Empty(props: JSX.IntrinsicElements['div']) {
  return useSearch().items.length ? null : <div {...props} />
}

function Status({
  children,
  ...props
}: Container & { children: ReactNode | ((state: { count: number }) => ReactNode) }) {
  const { items } = useSearch()

  return (
    <div {...props} role="status">
      {typeof children === 'function' ? children({ count: items.length }) : children}
    </div>
  )
}

function Shortcut({
  children,
  className,
}: {
  className?: string
  children: ReactNode | ((state: { text: string }) => ReactNode)
}) {
  const text = useContext(Key)

  return (
    <kbd className={className}>
      {typeof children === 'function' ? children({ text }) : children}
    </kbd>
  )
}

export const searchParts = { Root: SearchRoot, Input, List, Item, Empty, Status, Shortcut }
