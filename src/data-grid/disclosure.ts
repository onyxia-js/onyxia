import { type KeyboardEvent, type Ref, useId, useRef, useState } from 'react'

/** State and element bindings for a grid disclosure. */
export interface GridDisclosure {
  /** Whether the panel is open. */
  open: boolean
  /** Changes visibility without moving focus. */
  setOpen: (open: boolean) => void
  /** Closes the panel and returns focus to the trigger. */
  dismiss: () => void
  /** Bindings for the disclosure button. */
  trigger: {
    /** Attach to the trigger button so it can receive restored focus. */
    ref: Ref<HTMLButtonElement>
    /** Exposes the open state to assistive technology. */
    'aria-expanded': boolean
    /** Identifies the panel when it is mounted. */
    'aria-controls': string | undefined
    /** Toggles the panel. */
    onClick: () => void
    /** Dismisses with Escape. */
    onKeyDown: (event: KeyboardEvent) => void
  }
  /** Bindings for the panel container. */
  panel: {
    /** Matches the trigger's aria-controls value. */
    id: string
    /** Dismisses with Escape unless a nested control already handled it. */
    onKeyDown: (event: KeyboardEvent) => void
  }
}

/** Shares disclosure visibility, accessible relationships, and Escape focus recovery. */
export function useGridDisclosure(): GridDisclosure {
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  function dismiss() {
    if (open) {
      setOpen(false)
      buttonRef.current?.focus({ preventScroll: true })
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (
      open &&
      event.key === 'Escape' &&
      !event.defaultPrevented &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      dismiss()
    }
  }

  return {
    open,
    setOpen,
    dismiss,
    trigger: {
      ref: buttonRef,
      'aria-expanded': open,
      'aria-controls': open ? id : undefined,
      onClick: () => setOpen((current) => !current),
      onKeyDown,
    },
    panel: { id, onKeyDown },
  }
}
