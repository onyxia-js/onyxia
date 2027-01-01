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

export function handleSearchKey(
  event: KeyEvent,
  query: string,
  clear: () => void,
  openFirst?: () => void,
  firstResult?: HTMLButtonElement | null,
) {
  if (event.defaultPrevented || event.nativeEvent.isComposing) {
    return
  }

  if (event.key === 'Escape' && query) {
    event.preventDefault()
    clear()
  } else if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return
  } else if (event.key === 'ArrowDown' && firstResult) {
    event.preventDefault()
    firstResult.focus()
  } else if (event.key === 'Enter' && query.trim() && openFirst) {
    event.preventDefault()
    openFirst()
  }
}
