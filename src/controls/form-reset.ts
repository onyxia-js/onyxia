import { useLayoutEffect, type RefObject } from 'react'

/** Reset React-owned input state when the owning form accepts a reset. */
export function useFormReset(input: RefObject<HTMLInputElement | null>, reset?: () => void) {
  useLayoutEffect(() => {
    const form = input.current?.form

    if (!form || !reset) {
      return
    }

    function handleReset(event: Event) {
      // A trusted click can run microtasks between listeners. Wait for the whole
      // event so later listeners (including React's onReset) can cancel it.
      setTimeout(() => {
        if (input.current?.form === form && !event.defaultPrevented) {
          reset?.()
        }
      }, 0)
    }

    form.addEventListener('reset', handleReset)
    return () => form.removeEventListener('reset', handleReset)
  })
}
