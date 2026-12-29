import { type CameraHandle, One } from 'one'
import { Camera } from 'one/ui'
import type {
  CameraRecording,
  CameraSession,
  CameraSessionSnapshot,
  CameraSessionStartOptions,
} from 'onyxia/camera/types.js'

export type { CameraCapturedPicture, CameraFrame, CameraHandle, CameraPictureOptions } from 'one'

export type {
  CameraProps,
  CameraRecording,
  CameraSession,
  CameraSessionSnapshot,
  CameraSessionStartOptions,
  CameraSessionState,
} from 'onyxia/camera/types.js'

export { Camera }

/** Permission status returned by One's camera permission API. */
export type CameraPermissionResponse = Awaited<
  ReturnType<typeof One.ImagePicker.getCameraPermissions>
>

/** Read camera permission without prompting, using One's Image Picker API. */
export function getCameraPermissions(): Promise<CameraPermissionResponse> {
  return One.ImagePicker.getCameraPermissions()
}

/** Request camera permission using One's Image Picker API. */
export function requestCameraPermissions(): Promise<CameraPermissionResponse> {
  return One.ImagePicker.requestCameraPermissions()
}

/**
 * Control one recording through a mounted One camera handle.
 *
 * The session reports elapsed time while recording and coalesces concurrent
 * stop calls. One remains responsible for capture, output creation, and host
 * behavior.
 *
 * @platform ios android web
 */
export function createCameraSession(camera: CameraHandle): CameraSession {
  let snapshot: CameraSessionSnapshot = { state: 'idle', elapsedSeconds: 0 }
  let startedAt = 0
  let timer: ReturnType<typeof setInterval> | undefined
  let stopPromise: Promise<CameraRecording> | undefined

  let startPromise: ReturnType<CameraHandle['startRecording']> | undefined
  let activeTake: Promise<CameraRecording> | undefined
  let disposed = false
  const listeners = new Set<(snapshot: CameraSessionSnapshot) => void>()

  const notify = (listener: (snapshot: CameraSessionSnapshot) => void) => {
    try {
      listener(snapshot)
    } catch {
      // Listener failures must not interfere with camera capture.
    }
  }

  const publish = (next: CameraSessionSnapshot) => {
    snapshot = next
    for (const listener of listeners) {
      notify(listener)
    }
  }

  const stopTimer = () => {
    if (timer) {
      clearInterval(timer)
    }

    timer = undefined
  }

  return {
    snapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      notify(listener)
      return () => listeners.delete(listener)
    },
    async startRecording(options: CameraSessionStartOptions = {}) {
      if (disposed) {
        throw new Error('Camera session is disposed')
      }

      if (snapshot.state !== 'idle') {
        throw new Error(`Cannot start a camera recording while session is ${snapshot.state}`)
      }

      publish({ state: 'starting', elapsedSeconds: 0 })
      // A subscriber can dispose synchronously before there is a host promise to stop.
      if (disposed) {
        throw new Error('Camera session is disposed')
      }

      try {
        startPromise = camera.startRecording(options)

        const { finished } = await startPromise

        // Only the current take can end the session. An explicit stop owns its
        // own result, even if the host settles finished after a reset.
        const finish = (result: { recording: CameraRecording } | { error: Error }) => {
          if (activeTake !== finished) {
            return
          }

          activeTake = undefined
          stopTimer()
          stopPromise = finished

          const elapsedSeconds = (Date.now() - startedAt) / 1000

          publish(
            'recording' in result
              ? { state: 'completed', elapsedSeconds, recording: result.recording }
              : { state: 'failed', elapsedSeconds, error: result.error },
          )
        }

        void finished.then(
          (recording) => finish({ recording }),
          (cause) => finish({ error: cause instanceof Error ? cause : new Error(String(cause)) }),
        )

        if (disposed) {
          return
        }

        activeTake = finished
        startedAt = Date.now()
        timer = setInterval(() => {
          if (!disposed && snapshot.state === 'recording') {
            publish({
              ...snapshot,
              elapsedSeconds: (Date.now() - startedAt) / 1000,
            })
          }
        }, 200)

        publish({ state: 'recording', elapsedSeconds: 0 })
      } catch (cause) {
        const error = cause instanceof Error ? cause : new Error(String(cause))

        if (!disposed) {
          publish({ state: 'failed', elapsedSeconds: 0, error })
        }

        throw error
      } finally {
        startPromise = undefined
      }
    },
    stopRecording() {
      if (disposed) {
        return Promise.reject(new Error('Camera session is disposed'))
      }

      if (stopPromise) {
        return stopPromise
      }

      if (snapshot.state !== 'recording') {
        return Promise.reject(
          new Error(`Cannot stop a camera recording while session is ${snapshot.state}`),
        )
      }

      activeTake = undefined
      stopTimer()

      const elapsedSeconds = (Date.now() - startedAt) / 1000

      // Install the shared promise before a stopping subscriber can call stop or dispose.
      stopPromise = Promise.resolve()
        .then(() => camera.stopRecording())
        .then(
          (recording) => {
            if (!disposed) {
              publish({ state: 'completed', elapsedSeconds, recording })
            }

            return recording
          },
          (cause: unknown) => {
            const error = cause instanceof Error ? cause : new Error(String(cause))

            if (!disposed) {
              publish({ state: 'failed', elapsedSeconds, error })
            }

            throw error
          },
        )

      publish({ state: 'stopping', elapsedSeconds })

      return stopPromise
    },
    reset() {
      if (disposed) {
        throw new Error('Camera session is disposed')
      }

      if (snapshot.state !== 'completed' && snapshot.state !== 'failed') {
        throw new Error(`Cannot reset a camera session while it is ${snapshot.state}`)
      }

      stopPromise = undefined
      startedAt = 0
      publish({ state: 'idle', elapsedSeconds: 0 })
    },
    async dispose() {
      if (disposed) {
        return
      }

      const state = snapshot.state

      disposed = true
      activeTake = undefined
      stopTimer()
      listeners.clear()
      snapshot = { state: 'disposed', elapsedSeconds: snapshot.elapsedSeconds }
      if (state === 'recording') {
        await camera.stopRecording().catch(() => undefined)
      } else if (state === 'starting' && startPromise) {
        await startPromise.then(
          async () => camera.stopRecording().catch(() => undefined),
          () => undefined,
        )
      } else if (state === 'stopping' && stopPromise) {
        await stopPromise.catch(() => undefined)
      }
    },
  }
}
