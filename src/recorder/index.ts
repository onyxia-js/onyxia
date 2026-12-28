import { backend } from './backend'
import type {
  AudioRecorder,
  FileRecordingResult,
  RecorderCapabilities,
} from 'onyxia/recorder/types.js'

export type * from './types.js'

/** Return the current One host's microphone recording capabilities. */
export const getRecorderCapabilities: () => RecorderCapabilities = backend.capabilities

/** Create an owned recorder. Call `dispose()` when its lifetime ends. */
export const createAudioRecorder: () => AudioRecorder = () => backend.create(false) as AudioRecorder

/** Stream PCM to a cache file and finalize without returning the entire WAV in memory. */
export function createFileRecorder(): AudioRecorder<FileRecordingResult> {
  return backend.create(true) as AudioRecorder<FileRecordingResult>
}
