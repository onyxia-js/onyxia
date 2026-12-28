import { One } from 'one'
import { RecorderAndroid } from './native/android/RecorderAndroid.kt'
import { createNativeRecorder } from 'onyxia/recorder/native-recorder.js'
import type { NativePermissionBridge, NativeRecorderBridge } from 'onyxia/recorder/native-types.js'

import type { RecorderCapabilities, RecorderPermissionState } from 'onyxia/recorder/types.js'

const mapPermission = (state: string): RecorderPermissionState =>
  state === 'granted' || state === 'denied' ? state : 'undetermined'

const bridge: NativeRecorderBridge = {
  status: async (id) => {
    const status = await RecorderAndroid.status(id)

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
    RecorderAndroid.start(id, path, sampleRate, channels, limit),
  pause: (id) => RecorderAndroid.pause(id),
  resume: (id) => RecorderAndroid.resume(id),
  stop: (id, fileOnly) => RecorderAndroid.stop(id, fileOnly),
  cancel: (id) => RecorderAndroid.cancel(id),
}

const permissions: NativePermissionBridge = {
  get: async () => mapPermission(await One.Audio.getRecordingPermissionStatus()),
  request: async () => mapPermission(await One.Audio.requestRecordingPermission()),
}

const capabilities: RecorderCapabilities = {
  supported: true,
  pause: true,
  metering: true,
  userGestureRequired: false,
  background: 'pauses',
  reason:
    'Capture pauses when the app backgrounds; Android requires the RECORD_AUDIO permission in the app manifest.',
}

export const backend = {
  capabilities: () => ({ ...capabilities }),
  create: (fileOnly = false) =>
    createNativeRecorder({ fileOnly, bridge, permissions, capabilities }),
}
