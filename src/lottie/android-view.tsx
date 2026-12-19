import { OnyxiaAnimation } from './native/android/OnyxiaAnimation.kt'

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
      onProgress={(value) => message(JSON.stringify({ type: 'progress', value }))}
      onEnded={() => message(JSON.stringify({ type: 'ended' }))}
      onFailure={fail}
    />
  )
}
