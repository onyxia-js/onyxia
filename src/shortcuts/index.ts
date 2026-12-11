import { createShortcuts as createRuntime } from 'onyxia/shortcuts/engine/runtime/createRuntime.js'
import { host } from 'onyxia/shortcuts/host.js'
import type { ShortcutOptions, ShortcutRuntime } from 'onyxia/shortcuts/engine/types/public.js'

export * from 'onyxia/shortcuts/shared.js'

/**
 * Creates a headless shortcut runtime.
 *
 * Pass `target` to attach automatically to a web `Document` or element. On
 * native One hosts, forward focused element keyboard events to `handleEvent`.
 * Ordinary app commands and their menu shortcuts should remain declared with
 * One's `defineCommands` and `useCommand` APIs.
 *
 * @example
 * ```tsx
 * import { useCommandAction } from 'one'
 * import { useEffect, type KeyboardEvent } from 'react'
 * import { createShortcuts } from 'onyxia/shortcuts'
 *
 * const shortcuts = createShortcuts({})
 * const handleKeyboardEvent = (event: KeyboardEvent) =>
 *   shortcuts.handleEvent(event.nativeEvent)
 *
 * function AdvancedBindings() {
 *   const runCommand = useCommandAction()
 *   useEffect(() => {
 *     const binding = shortcuts.bind({
 *       sequence: 'g p',
 *       handler: () => runCommand('projects.open'),
 *     })
 *     return () => binding.dispose()
 *   }, [runCommand])
 *   return <main onKeyDown={handleKeyboardEvent} />
 * }
 * ```
 */
export function createShortcuts(options: ShortcutOptions): ShortcutRuntime {
  return createRuntime(options, host)
}
