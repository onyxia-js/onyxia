import { backend } from './backend'
import type { AudioRecorder, RecorderCapabilities } from './types'

export type * from './types'

/** Return the current One host's microphone recording capabilities. */
export const getRecorderCapabilities: () => RecorderCapabilities =
  backend.capabilities

/** Create an owned recorder. Call `dispose()` when its lifetime ends. */
export const createAudioRecorder: () => AudioRecorder = backend.create
