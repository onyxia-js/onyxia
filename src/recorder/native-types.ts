import type { RecorderPermissionState, RecorderState } from 'onyxia/recorder/types.js'

export type NativeRecorderStatus = {
  state: RecorderState
  durationSeconds: number
  meterLevel: number | null
  error?: string | null
}

export type NativeRecording = {
  bytes: Uint8Array
  durationSeconds: number
  sampleRate: number
  channels: number
  path: string
}

export type NativeRecorderBridge = {
  status(id: string): Promise<NativeRecorderStatus>
  start(
    id: string,
    path: string,
    sampleRate: number,
    channels: number,
    limit: number,
  ): Promise<void>
  pause(id: string): Promise<void>
  resume(id: string): Promise<void>
  stop(id: string, fileOnly: boolean): Promise<NativeRecording>
  cancel(id: string): Promise<void>
}

export type NativePermissionBridge = {
  get(): Promise<RecorderPermissionState>
  request(): Promise<RecorderPermissionState>
}
