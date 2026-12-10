import type { ComponentType } from 'react'
import * as native from './native/android/OnyxiaAnimation.kt'

interface AndroidAnimationProps {
  json: string
  command: string
  onReady(duration: number): void
  onProgress(progress: number): void
  onEnded(): void
  onFailure(message: string): void
}

const OnyxiaAnimation = Reflect.get(
  native,
  'OnyxiaAnimation',
) as ComponentType<AndroidAnimationProps>

export function AndroidView({
  json,
  command,
  message,
  fail,
}: {
  json: string
  command: string
  message(message: string): void
  fail(message: string): void
}) {
  return (
    <OnyxiaAnimation
      json={json}
      command={command}
      onReady={(value) => message(JSON.stringify({ type: 'ready', value }))}
      onProgress={(value) =>
        message(JSON.stringify({ type: 'progress', value }))
      }
      onEnded={() => message(JSON.stringify({ type: 'ended' }))}
      onFailure={fail}
    />
  )
}
