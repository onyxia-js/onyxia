import { backend } from 'onyxia/recorder/backend.js'
import type { AudioRecorder, RecorderCapabilities } from 'onyxia/recorder/types.js'

export type * from 'onyxia/recorder/types.js'

/** Return the current One host's microphone recording capabilities. */
export const getRecorderCapabilities: () => RecorderCapabilities =
  backend.capabilities

/** Create an owned recorder. Call `dispose()` when its lifetime ends. */
export const createAudioRecorder: () => AudioRecorder = backend.create
