import { OnyxiaRecorder } from './native/OnyxiaRecorder/Recorder.swift'
import { createNativeRecorder } from 'onyxia/recorder/native-recorder.js'
import type { NativePermissionBridge, NativeRecorderBridge } from 'onyxia/recorder/native-types.js'

import type { RecorderCapabilities, RecorderPermissionState } from 'onyxia/recorder/types.js'

const mapPermission = (state: string): RecorderPermissionState =>
  state === 'granted' || state === 'denied' || state === 'unavailable' || state === 'unsupported'
    ? state
    : 'undetermined'

const bridge: NativeRecorderBridge = {
  status: async (id) => {
    const status = await OnyxiaRecorder.status(id)

    return {
      ...status,
      state: status.state as
        | 'idle'
        | 'starting'
        | 'recording'
        | 'paused'
        | 'limited'
        | 'interrupted'
        | 'error',
    }
  },
  start: (id, path, sampleRate, channels, limit) =>
    OnyxiaRecorder.start(id, path, sampleRate, channels, limit),
  pause: (id) => OnyxiaRecorder.pause(id),
  resume: (id) => OnyxiaRecorder.resume(id),
  stop: (id, fileOnly) => OnyxiaRecorder.stop(id, fileOnly),
  cancel: (id) => OnyxiaRecorder.cancel(id),
}

const permissions: NativePermissionBridge = {
  get: async () => mapPermission(await OnyxiaRecorder.permissionState()),
  request: async () => mapPermission(await OnyxiaRecorder.requestPermission()),
}

const capabilities: RecorderCapabilities = {
  supported: true,
  pause: true,
  metering: true,
  userGestureRequired: false,
  background: 'pauses',
  reason:
    'Capture pauses when the app backgrounds; an iOS app needs the microphone usage description before requesting access.',
}

export const backend = {
  capabilities: () => ({ ...capabilities }),
  create: (fileOnly = false) =>
    createNativeRecorder({ fileOnly, bridge, permissions, capabilities }),
}
