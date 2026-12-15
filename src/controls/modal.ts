import { platform } from 'one'
import { useLayoutEffect, useRef } from 'react'

// Focus.Scope contains keyboard focus. Hide siblings from assistive technologies
// for the lifetime of the inline modal, preserving any existing isolation.
export function useModalSurface(open: boolean) {
  const surface = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (!open || !surface.current) {
      return
    }

    // On the web, inert would block Focus.Scope from restoring the opener during unmount.
    const attribute = platform === 'web' ? 'aria-hidden' : 'inert'
    const changed = new Map<Element, string | null>()

    for (
      let node: Element | null = surface.current;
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

    return () => {
      for (const [other, original] of changed) {
        if (original === null) {
          other.removeAttribute(attribute)
        } else {
          other.setAttribute(attribute, original)
        }
      }
    }
  }, [open])

  return surface
}
