import type { JSX } from 'one/jsx-runtime'

type KeyEvent = Parameters<NonNullable<JSX.IntrinsicElements['main']['onKeyDown']>>[0]

export function focusSearch(event: KeyEvent, input: HTMLInputElement | null) {
  if (
    input &&
    !event.defaultPrevented &&
    !event.nativeEvent.isComposing &&
    !event.altKey &&
    !event.shiftKey &&
    (event.metaKey || event.ctrlKey) &&
    event.key.toLowerCase() === 'f'
  ) {
    event.preventDefault()
    input.focus()
    input.setSelectionRange?.(0, input.value.length)
  }
}
