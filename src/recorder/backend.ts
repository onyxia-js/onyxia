import { One } from 'one'
import { RecorderError } from 'onyxia/recorder/types.js'
import type { AudioRecorder, RecorderCapabilities } from 'onyxia/recorder/types.js'

/** Host implementation selected by One's platform file resolution. */
export const backend = {
  capabilities: (): RecorderCapabilities => ({
    supported: false,
    pause: false,
    metering: false,
    userGestureRequired: false,
    background: 'unsupported',
    reason: `Microphone WAV capture is not implemented on ${One.platform}.`,
  }),
  create(): AudioRecorder {
    throw new RecorderError(
      'unsupported',
      `Microphone WAV capture is not implemented on ${One.platform}.`,
    )
  },
}
