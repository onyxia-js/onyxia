import type { ReactNode } from 'react'

export type ToastActionDetails = { source: 'keyboard' | 'mouse' }

type Handler = (event: Event, details: ToastActionDetails) => unknown
type Kind = 'success' | 'error' | 'info' | 'warning' | 'loading'
type Options<T> = {
  id?: string
  title?: T
  description?: T
  type?: Kind
  duration?: number
  priority?: 'polite' | 'assertive'
  dismissible?: boolean
  action?: { label: T; onAction?: Handler; dismiss?: boolean }
  cancel?: { label: T; onCancel?: Handler }
}

export type Toast<T> = Options<T> & { id: string; version: number; duration: number }

type Publish<T> = (title: T, options?: Options<T>) => string

/** Notification queue shared by publishers and a toast viewport. */
export type Toaster<T = ReactNode> = Record<Kind, Publish<T>> & {
  /** Subscribe to queue changes. */
  subscribe: (listener: () => void) => () => void
  /** Current notifications, newest first. */
  toasts: () => readonly Toast<T>[]
  /** Add a notification. */
  add: (options: Options<T>) => string
  /** Update a notification by ID. */
  update: (id: string, options: Options<T>) => void
  /** Remove one or all notifications. */
  dismiss: (id?: string) => void
}

/** Creates a notification queue with a default timeout in milliseconds. */
export function createToaster<T = ReactNode>({
  duration = 5000,
}: { duration?: number } = {}): Toaster<T> {
  let queue: Toast<T>[] = []
  const listeners = new Set<() => void>()
  let serial = 0
  function publish(next: Toast<T>[]) {
    queue = next
    listeners.forEach((listener) => listener())
  }

  function add(options: Options<T>) {
    const version = ++serial
    const id = options.id ?? 'toast-' + version
    const toast = {
      priority: options.type === 'error' ? ('assertive' as const) : ('polite' as const),
      ...options,
      id,
      version,
      duration: options.duration ?? (options.type === 'loading' ? Infinity : duration),
    }

    publish([toast, ...queue.filter((item) => item.id !== id)])
    return id
  }

  const send =
    (type: Kind): Publish<T> =>
    (title, options) =>
      add({ ...options, type, title })

  return {
    add,
    success: send('success'),
    error: send('error'),
    info: send('info'),
    warning: send('warning'),
    loading: send('loading'),
    toasts: () => queue,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    dismiss(id) {
      publish(id === undefined ? [] : queue.filter((item) => item.id !== id))
    },
    update(id, options) {
      const existing = queue.find((item) => item.id === id)

      if (existing) {
        add({ ...existing, ...options, id })
      }
    },
  }
}
