import { notify } from './notify.js'
import { One } from 'one'
import { inspectWav } from 'onyxia/recorder/wav.js'
import { resolveRecorderOptions } from 'onyxia/recorder/options.js'
import {
  RecorderError,
  type AudioRecorder,
  type RecorderCapabilities,
  type RecorderOptions,
  type RecorderPermissionState,
  type RecorderSnapshot,
  type RecorderState,
  type RecordingResult,
  type FileRecordingResult,
} from 'onyxia/recorder/types.js'

import type {
  NativePermissionBridge,
  NativeRecording,
  NativeRecorderBridge,
  NativeRecorderStatus,
} from 'onyxia/recorder/native-types.js'

type NativeRecorderOptions = {
  fileOnly: boolean
  bridge: NativeRecorderBridge
  permissions: NativePermissionBridge
  capabilities: RecorderCapabilities
}

let nextId = 0

/** Build the shared state, output ownership, and lifecycle contract around a host PCM bridge. */
export function createNativeRecorder({
  fileOnly,
  bridge,
  permissions,
  capabilities,
}: NativeRecorderOptions): AudioRecorder<RecordingResult | FileRecordingResult> {
  // A late stop or failed start may still need to clean up its own native take.
  let currentId = ''
  const listeners = new Set<(snapshot: RecorderSnapshot) => void>()
  const { File, Paths } = One.FileSystem
  let state: RecorderState = 'idle'
  let permission: RecorderPermissionState = 'undetermined'
  let nativeStatus: NativeRecorderStatus = {
    state: 'idle',
    durationSeconds: 0,
    meterLevel: null,
  }

  let error: RecorderError | undefined
  let options: ReturnType<typeof resolveRecorderOptions> = { sampleRate: 44100, channels: 1 }
  let disposed = false
  let pollingId = ''
  let cancelling: Promise<void> | undefined
  let retryCancelId = ''
  let timer: ReturnType<typeof setInterval> | undefined
  let offAppState: (() => void) | undefined
  let offInterruptions: (() => void) | undefined

  const active = () => {
    if (disposed) {
      throw new RecorderError('disposed', 'This recorder has been disposed.')
    }
  }

  const checkTake = (id: string) => {
    active()
    if (id !== currentId) {
      throw new RecorderError('invalid-state', 'Recording was discarded.')
    }
  }

  const snapshot = (): RecorderSnapshot => ({
    state,
    permission,
    durationSeconds: nativeStatus.durationSeconds,
    meterLevel: state === 'recording' ? nativeStatus.meterLevel : null,
    error,
  })

  const emit = () => {
    const current = snapshot()

    for (const listener of listeners) {
      notify(listener, current)
    }
  }

  const updateStatus = async () => {
    if (
      !currentId ||
      pollingId === currentId ||
      disposed ||
      !['recording', 'paused', 'interrupted'].includes(state)
    ) {
      return
    }

    const id = currentId
    const observed = state

    pollingId = id
    try {
      const status = await bridge.status(id)

      if (id !== currentId || state !== observed) {
        return
      }

      nativeStatus = status
      if (nativeStatus.state === 'error') {
        throw new RecorderError(
          'capture-failed',
          nativeStatus.error ?? 'The microphone backend failed.',
        )
      }

      if (state === 'recording' && nativeStatus.state === 'limited') {
        state = 'limited'
      }

      if (state === 'recording' && nativeStatus.state === 'interrupted') {
        state = 'interrupted'
      }

      emit()
    } catch (cause) {
      if (id === currentId && observed === state) {
        fail(cause)
      }
    } finally {
      if (pollingId === id) {
        pollingId = ''
      }
    }
  }

  const fail = (cause: unknown): RecorderError => {
    const message = cause instanceof Error ? cause.message : String(cause)
    let failure: RecorderError

    if (cause instanceof RecorderError) {
      failure = cause
    } else if (/permission.*(?:denied|not granted)/i.test(message)) {
      permission = 'denied'
      failure = new RecorderError('permission-denied', message, { cause })
    } else if (/(?:no usable|cannot capture|microphone input|input device)/i.test(message)) {
      permission = 'unavailable'
      failure = new RecorderError('microphone-unavailable', message, { cause })
    } else {
      failure = new RecorderError('capture-failed', 'Microphone capture failed.', {
        cause,
      })
    }

    error = failure
    state = 'error'
    emit()
    return failure
  }

  const requestPermission = async () => {
    active()
    permission = await permissions.request()
    emit()
    return permission
  }

  const start = async (next?: RecorderOptions) => {
    active()
    if (cancelling || state !== 'idle') {
      throw new RecorderError('invalid-state', `Cannot start while ${state}.`)
    }

    if (!capabilities.supported) {
      throw new RecorderError(
        'unsupported',
        capabilities.reason ?? 'Microphone recording is unavailable.',
      )
    }

    const nextOptions = resolveRecorderOptions(options, next)

    const id = `onyxia-recorder-${Date.now()}-${nextId++}`

    currentId = id
    state = 'starting'
    options = nextOptions

    error = undefined
    try {
      emit()
      checkTake(id)

      let status = await permissions.get()

      checkTake(id)
      if (status === 'undetermined') {
        status = await permissions.request()
        checkTake(id)
      }

      permission = status

      if (permission !== 'granted') {
        throw new RecorderError(
          permission === 'denied'
            ? 'permission-denied'
            : permission === 'unavailable'
              ? 'microphone-unavailable'
              : 'unsupported',
          `Microphone permission is ${permission}.`,
        )
      }

      const file = new File(Paths.cache, `${id}-${crypto.randomUUID()}.wav`)

      await bridge.start(
        id,
        file.uri,
        options.sampleRate,
        options.channels,
        options.maxDurationSeconds ?? 0,
      )

      checkTake(id)
      nativeStatus = { state: 'recording', durationSeconds: 0, meterLevel: 0 }
      if (One.AppState.current() === 'background') {
        await bridge.pause(id)
        checkTake(id)
        state = 'paused'
      } else {
        state = 'recording'
      }

      emit()
    } catch (cause) {
      await bridge.cancel(id).catch(() => {})
      if (id !== currentId) {
        throw cause
      }

      throw fail(cause)
    }
  }

  const changeCapture = async (action: 'pause' | 'resume') => {
    active()
    if (!currentId) {
      throw new RecorderError('invalid-state', 'No active recording.')
    }

    if (
      action === 'pause' ? state !== 'recording' : state !== 'paused' && state !== 'interrupted'
    ) {
      throw new RecorderError('invalid-state', `Cannot ${action} while ${state}.`)
    }

    const id = currentId
    const previous = state

    try {
      await bridge[action](id)
      checkTake(id)
      if (state !== previous) {
        return
      }

      const status = await bridge.status(id)

      checkTake(id)
      if (state !== previous) {
        return
      }

      nativeStatus = status
      state = status.state === 'limited' ? 'limited' : action === 'pause' ? 'paused' : 'recording'
      emit()
    } catch (cause) {
      if (currentId !== id || state !== previous) {
        throw cause
      }

      throw fail(cause)
    }
  }

  const pause = () => changeCapture('pause')
  const resume = () => changeCapture('resume')

  const cancel = async () => {
    active()
    if (cancelling) {
      return cancelling
    }

    const id = currentId || retryCancelId

    if (!id) {
      return
    }

    // Invalidate pending callbacks before awaiting cleanup. A failed cleanup can be retried
    // without granting those callbacks ownership again.
    currentId = ''
    retryCancelId = ''
    try {
      cancelling = bridge.cancel(id)
      await cancelling
    } catch (cause) {
      if (disposed) {
        throw cause
      }

      retryCancelId = id
      throw fail(cause)
    } finally {
      cancelling = undefined
    }

    if (disposed) {
      return
    }

    nativeStatus = { state: 'idle', durationSeconds: 0, meterLevel: null }
    error = undefined
    state = 'idle'
    emit()
  }

  const stop = async (): Promise<RecordingResult | FileRecordingResult> => {
    active()
    if (!currentId || !['recording', 'paused', 'limited', 'interrupted'].includes(state)) {
      throw new RecorderError('invalid-state', `Cannot stop while ${state}.`)
    }

    const id = currentId

    state = 'finalizing'
    emit()

    let output: NativeRecording

    try {
      checkTake(id)
      output = await bridge.stop(id, fileOnly)
    } catch (cause) {
      await bridge.cancel(id).catch(() => {})
      if (id !== currentId) {
        throw cause
      }

      throw fail(cause)
    }

    let result: FileRecordingResult

    try {
      if (currentId !== id || disposed || state !== 'finalizing') {
        throw new RecorderError('invalid-state', 'Recording was discarded while finishing.')
      }

      const metadata = fileOnly ? output : inspectWav(output.bytes)

      if (metadata.durationSeconds <= 0) {
        throw new RecorderError('empty-recording', 'The microphone produced no audio samples.')
      }

      result = {
        mimeType: 'audio/wav',
        durationSeconds: metadata.durationSeconds,
        sampleRate: metadata.sampleRate,
        channels: metadata.channels,
        path: output.path,
      }
    } catch (cause) {
      await One.FileSystem.delete(output.path).catch(() => {})
      if (currentId !== id || disposed || state !== 'finalizing') {
        throw cause
      }

      throw fail(cause)
    }

    currentId = ''
    nativeStatus = { state: 'idle', durationSeconds: 0, meterLevel: null }
    state = 'idle'
    emit()
    return fileOnly ? result : { ...result, bytes: output.bytes }
  }

  offAppState = One.AppState.subscribe((appState) => {
    if (appState === 'background' && state === 'recording') {
      void pause().catch(() => {})
    }
  })

  offInterruptions = One.Audio.watchInterruptions((event) => {
    if (!currentId) {
      return
    }

    if (event.type === 'began' && (state === 'recording' || state === 'paused')) {
      const id = currentId
      const wasRecording = state === 'recording'
      const pauseCapture = wasRecording ? bridge.pause(id) : Promise.resolve()

      void pauseCapture
        .then(() => {
          if (id !== currentId || (state !== 'recording' && state !== 'paused')) {
            return
          }

          state = 'interrupted'
          emit()
        })
        .catch((cause) => {
          if (id === currentId && state !== 'finalizing') {
            fail(cause)
          }
        })
    } else if (event.type === 'ended' && state === 'interrupted') {
      state = 'paused'
      emit()
    }
  })

  void permissions
    .get()
    .then((status) => {
      if (!disposed) {
        permission = status
        emit()
      }
    })
    .catch(() => {})

  timer = setInterval(() => void updateStatus(), 200)

  return {
    capabilities: () => ({ ...capabilities }),
    snapshot,
    subscribe(listener) {
      active()
      listeners.add(listener)
      notify(listener, snapshot())
      return () => {
        listeners.delete(listener)
      }
    },
    requestPermission,
    start,
    pause,
    resume,
    restart: async (next) => {
      if (state !== 'idle') {
        await cancel()
      }

      await start(next)
    },
    stop,
    cancel,
    dispose() {
      if (disposed) {
        return
      }

      disposed = true
      offAppState?.()
      offInterruptions?.()
      offAppState = undefined
      offInterruptions = undefined
      if (timer) {
        clearInterval(timer)
      }

      timer = undefined

      const id = currentId || retryCancelId

      currentId = ''
      if (id) {
        void bridge.cancel(id).catch(() => {})
      }

      listeners.clear()
      state = 'idle'
    },
  }
}
