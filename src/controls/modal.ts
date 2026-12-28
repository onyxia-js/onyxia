import { platform, useKeyboardValues } from 'one'
import { useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from 'react'

type Stack = {
  layers: HTMLElement[]
  changed: Map<Element, string | null>
}

const stacks = new WeakMap<object, Stack>()
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function stackFor(node: HTMLElement) {
  const owner = node.ownerDocument ?? document
  let stack = stacks.get(owner)

  if (!stack) {
    stack = { layers: [], changed: new Map() }
    stacks.set(owner, stack)
  }

  return stack
}

// Recompute from the original attributes so removing a lower layer out of order
// never exposes the background or leaves the surviving surface inert.
function isolate({ layers, changed }: Stack) {
  const attribute = platform === 'web' ? 'aria-hidden' : 'inert'

  for (const [other, original] of changed) {
    if (original === null) {
      other.removeAttribute(attribute)
    } else {
      other.setAttribute(attribute, original)
    }
  }

  changed.clear()
  for (
    let node: Element | null = layers.at(-1) ?? null;
    node?.parentElement;
    node = node.parentElement
  ) {
    for (const other of Array.from(node.parentElement.children)) {
      if (
        other === node ||
        other.hasAttribute('inert') ||
        other.getAttribute('aria-hidden') === 'true' ||
        other.hasAttribute('data-modal-backdrop')
      ) {
        continue
      }

      changed.set(other, other.getAttribute(attribute))
      other.setAttribute(attribute, 'true')
    }
  }

  for (const listener of listeners) {
    listener()
  }
}

export function useModalSurface(open: boolean) {
  const surface = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const node = surface.current

    if (!open || !node) {
      return
    }

    const stack = stackFor(node)
    // Child layout effects run first when nested surfaces mount together.
    const index = stack.layers.findIndex((layer) => node.contains(layer))

    stack.layers.splice(index < 0 ? stack.layers.length : index, 0, node)
    isolate(stack)
    return () => {
      stack.layers = stack.layers.filter((layer) => layer !== node)
      isolate(stack)
    }
  }, [open])

  return surface
}

function useTopModal(surface: RefObject<HTMLElement | null>) {
  return useSyncExternalStore(
    subscribe,
    () => {
      const node = surface.current

      if (!node) {
        return true
      }

      const { layers } = stackFor(node)

      return !layers.includes(node) || layers.at(-1) === node
    },
    () => true,
  )
}

function useKeyboardInset(active: boolean, surface: RefObject<HTMLElement | null>) {
  const { height } = useKeyboardValues()

  useLayoutEffect(() => {
    if (!active) {
      return
    }

    let frame: number | undefined
    function reveal() {
      if (frame !== undefined) {
        cancelAnimationFrame(frame)
      }

      if (height.get() <= 0) {
        return
      }

      frame = requestAnimationFrame(() => {
        const node = surface.current
        const field = node?.ownerDocument?.activeElement

        if (field && node?.contains(field)) {
          field.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
        }
      })
    }

    reveal()

    const unsubscribe = height.subscribe(reveal)

    return () => {
      unsubscribe()
      if (frame !== undefined) {
        cancelAnimationFrame(frame)
      }
    }
  }, [height, active, surface])

  return height
}

// Non-modal dialogs still reveal focused fields, but never isolate their siblings.
export function useDialogSurface(open: boolean, modal = true) {
  const surface = useModalSurface(open && modal)
  const top = useTopModal(surface)
  const keyboard = useKeyboardInset(open && top, surface)

  return { surface, top, keyboard }
}
