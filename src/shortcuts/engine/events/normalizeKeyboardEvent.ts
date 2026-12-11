import type { ShortcutEvent } from 'onyxia/shortcuts/engine/types/public.js'
import { canonicalizePrimaryKey } from 'onyxia/shortcuts/engine/bindings/canonicalizeStep.js'
import type { NormalizedKeyEvent } from 'onyxia/shortcuts/engine/types/public.js'

export function normalizeKeyboardEvent(
  event: ShortcutEvent,
): NormalizedKeyEvent {
  return {
    type: event.type === 'keyup' ? 'keyup' : 'keydown',
    key: canonicalizePrimaryKey(event.key),
    code: event.code,
    modifiers: {
      alt: event.altKey,
      ctrl: event.ctrlKey,
      meta: event.metaKey,
      shift: event.shiftKey,
    },
    repeat: event.repeat,
    composing: event.isComposing,
    target: event.target,
    nativeEvent: event,
  }
}
