import { One } from 'one'
import { RecorderError } from './types'
import type { AudioRecorder, RecorderCapabilities } from './types'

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
