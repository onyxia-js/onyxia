import { useRef, useState } from 'react'

/** Controlled or uncontrolled state for a gallery. */
export interface UseLightboxOptions<T> {
  /** Ordered items supplied by the app. */
  media: readonly T[]
  /** Controlled visibility. */
  isOpen?: boolean
  /** Initial visibility when uncontrolled. */
  defaultOpen?: boolean
  /** Reports a request to change visibility. */
  onOpenChange?(open: boolean): void
  /** Controlled selected index. */
  index?: number
  /** Initial selected index when uncontrolled. */
  defaultIndex?: number
  /** Reports a request to change the selected index. */
  onIndexChange?(index: number): void
}

/** Props for a button that opens a registered thumbnail. */
export interface LightboxTriggerProps {
  /** Registers the trigger's host for transition measurement. */
  ref(node: HTMLElement | null): void
  /** Opens the associated item. */
  onClick(): void
}

/** Gallery state and selection actions. */
export interface LightboxState<T> {
  /** Ordered items supplied by the app. */
  items: readonly T[]
  /** Current item, or undefined when the list is empty. */
  item: T | undefined
  /** Number of items. */
  count: number
  /** Current requested visibility. */
  isOpen: boolean
  /** Current index, clamped to the available items. */
  index: number
  /** Open an item, or the first item when no index is given. */
  openAt(index?: number): void
  /** Request dismissal. */
  close(): void
  /** Request an index, clamped to the available items. */
  goTo(index: number): void
  /** Request the following item. */
  next(): void
  /** Request the preceding item. */
  prev(): void
  /** Request a visibility change. */
  setOpen(open: boolean): void
  /** Props for an opening button; spread these on the measured trigger. */
  getTriggerProps(index: number): LightboxTriggerProps
  /** Find a currently mounted trigger for a media index. */
  getTrigger(index: number): HTMLElement | null
}

function boundedIndex(value: number, count: number) {
  if (!Number.isFinite(value) || count <= 0) {
    return 0
  }

  return Math.min(count - 1, Math.max(0, Math.trunc(value)))
}

/** Own controlled or uncontrolled gallery visibility, selection, and triggers. */
export function useLightbox<T>(
  options: UseLightboxOptions<T>,
): LightboxState<T> {
  const triggers = useRef(new Map<number, HTMLElement>())
  const [ownOpen, setOwnOpen] = useState(options.defaultOpen ?? false)
  const [ownIndex, setOwnIndex] = useState(() =>
    boundedIndex(options.defaultIndex ?? 0, options.media.length),
  )

  const isOpen = options.isOpen ?? ownOpen
  const index = boundedIndex(options.index ?? ownIndex, options.media.length)

  function setOpen(value: boolean) {
    if (value === isOpen) {
      return
    }

    if (options.isOpen === undefined) {
      setOwnOpen(value)
    }

    options.onOpenChange?.(value)
  }

  function goTo(value: number) {
    if (options.media.length === 0) {
      return
    }

    const next = boundedIndex(value, options.media.length)

    if (next === index) {
      return
    }

    if (options.index === undefined) {
      setOwnIndex(next)
    }

    options.onIndexChange?.(next)
  }

  function openAt(value = 0) {
    if (options.media.length === 0) {
      return
    }

    goTo(value)
    setOpen(true)
  }

  function getTriggerProps(triggerIndex: number) {
    let registered: HTMLElement | null = null

    return {
      ref(node: HTMLElement | null) {
        if (node) {
          registered = node
          triggers.current.set(triggerIndex, node)
        } else if (triggers.current.get(triggerIndex) === registered) {
          triggers.current.delete(triggerIndex)
          registered = null
        }
      },
      onClick: () => openAt(triggerIndex),
    }
  }

  return {
    items: options.media,
    item: options.media[index],
    count: options.media.length,
    isOpen,
    index,
    openAt,
    close: () => setOpen(false),
    goTo,
    next: () => goTo(index + 1),
    prev: () => goTo(index - 1),
    setOpen,
    getTriggerProps,
    getTrigger: (triggerIndex: number) =>
      triggers.current.get(triggerIndex) ?? null,
  }
}
