import type { JSX } from 'one/jsx-runtime'

type KeyEvent = Parameters<NonNullable<JSX.IntrinsicElements['main']['onKeyDown']>>[0]

export function isCommandShortcut(event: KeyEvent) {
  return (
    !event.defaultPrevented &&
    !event.nativeEvent.isComposing &&
    !event.altKey &&
    !event.shiftKey &&
    event.metaKey !== event.ctrlKey
  )
}

export function focusSearch(event: KeyEvent, input: HTMLInputElement | null) {
  if (input && isCommandShortcut(event) && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    input.focus()
    input.setSelectionRange?.(0, input.value.length)
  }
}

export function handleSearchKey(
  event: KeyEvent,
  query: string,
  {
    clear,
    openFirst,
    firstResult,
  }: {
    clear?: () => void
    openFirst?: () => void
    firstResult?: () => HTMLButtonElement | null | undefined
  },
) {
  if (event.defaultPrevented || event.nativeEvent.isComposing) {
    return
  }

  if (event.key === 'Escape' && query && clear) {
    event.preventDefault()
    clear()
  } else if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return
  } else if (event.key === 'ArrowDown') {
    const result = firstResult?.()

    if (result) {
      event.preventDefault()
      result.focus()
    }
  } else if (event.key === 'Enter' && query.trim() && openFirst) {
    event.preventDefault()
    openFirst()
  }
}
