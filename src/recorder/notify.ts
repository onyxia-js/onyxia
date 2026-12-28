import type { RecorderSnapshot } from './types.js'

// Observer failures must never enter capture or output cleanup paths.
export function notify(listener: (snapshot: RecorderSnapshot) => void, snapshot: RecorderSnapshot) {
  try {
    listener(snapshot)
  } catch (error) {
    console.error(error)
  }
}
