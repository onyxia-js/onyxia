import type {
  ShortcutCapabilities,
  ShortcutEvent,
  ShortcutPlatform,
} from 'onyxia/shortcuts/engine/types/public.js'

export interface ShortcutHost {
  platform(): ShortcutPlatform
  capabilities(target?: object): ShortcutCapabilities
  delay(callback: () => void, milliseconds: number): () => void
  subscribe(
    target: object,
    callbacks: {
      key(event: ShortcutEvent): void
      capture?(event: ShortcutEvent): void
      reset(): void
    },
  ): () => void
  boundaryDepth(
    target: object | undefined,
    event: ShortcutEvent,
  ): number | undefined
  isEditableTarget(target: object | null): boolean
}

export function delay(callback: () => void, milliseconds: number): () => void {
  const timer = setTimeout(callback, milliseconds)

  return () => clearTimeout(timer)
}
