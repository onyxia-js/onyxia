import type { JSX } from 'one/jsx'

export function OnyxiaAnimation(props: {
  json: string
  command: string
  onReady(duration: number): void
  onProgress(progress: number): void
  onEnded(): void
  onFailure(message: string): void
  modifier?: unknown
}): JSX.Element
