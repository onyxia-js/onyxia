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
  const id = `onyxia-recorder-${Date.now()}-${nextId++}`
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
  let busy = false
  let polling = false
  let timer: ReturnType<typeof setInterval> | undefined
  let offAppState: (() => void) | undefined
  let offInterruptions: (() => void) | undefined

  const active = () => {
    if (disposed) {
      throw new RecorderError('disposed', 'This recorder has been disposed.')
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
      listener(current)
    }
  }

  const updateStatus = async () => {
    if (polling || disposed || !['recording', 'paused', 'interrupted'].includes(state)) {
      return
    }

    polling = true
    try {
      nativeStatus = await bridge.status(id)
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
      fail(cause)
    } finally {
      polling = false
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
    if (busy || state !== 'idle') {
      throw new RecorderError('invalid-state', `Cannot start while ${busy ? 'starting' : state}.`)
    }

    if (!capabilities.supported) {
      throw new RecorderError(
        'unsupported',
        capabilities.reason ?? 'Microphone recording is unavailable.',
      )
    }

    const nextOptions = resolveRecorderOptions(options, next)

    busy = true
    state = 'starting'
    emit()
    options = nextOptions

    error = undefined
    try {
      permission = await permissions.get()
      if (permission === 'undetermined') {
        permission = await permissions.request()
      }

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

      active()

      const file = new File(Paths.cache, `${id}-${crypto.randomUUID()}.wav`)

      await bridge.start(
        id,
        file.uri,
        options.sampleRate,
        options.channels,
        options.maxDurationSeconds ?? 0,
      )

      active()
      nativeStatus = { state: 'recording', durationSeconds: 0, meterLevel: 0 }
      if (One.AppState.current() === 'background') {
        await bridge.pause(id)
        state = 'paused'
      } else {
        state = 'recording'
      }

      emit()
    } catch (cause) {
      await bridge.cancel(id).catch(() => {})
      throw fail(cause)
    } finally {
      busy = false
    }
  }

  const pause = async () => {
    active()
    if (state !== 'recording') {
      throw new RecorderError('invalid-state', `Cannot pause while ${state}.`)
    }

    try {
      await bridge.pause(id)
      nativeStatus = await bridge.status(id)
      state = nativeStatus.state === 'limited' ? 'limited' : 'paused'
      emit()
    } catch (cause) {
      throw fail(cause)
    }
  }

  const resume = async () => {
    active()
    if (state !== 'paused' && state !== 'interrupted') {
      throw new RecorderError('invalid-state', `Cannot resume while ${state}.`)
    }

    try {
      await bridge.resume(id)
      state = 'recording'
      nativeStatus = await bridge.status(id)
      emit()
    } catch (cause) {
      throw fail(cause)
    }
  }

  const cancel = async () => {
    active()
    if (state !== 'idle' || busy) {
      await bridge.cancel(id)
    }

    nativeStatus = { state: 'idle', durationSeconds: 0, meterLevel: null }
    error = undefined
    state = 'idle'
    emit()
  }

  const stop = async (): Promise<RecordingResult | FileRecordingResult> => {
    active()
    if (!['recording', 'paused', 'limited', 'interrupted'].includes(state)) {
      throw new RecorderError('invalid-state', `Cannot stop while ${state}.`)
    }

    state = 'finalizing'
    emit()

    let output: NativeRecording

    try {
      output = await bridge.stop(id, fileOnly)
    } catch (cause) {
      await bridge.cancel(id).catch(() => {})
      throw fail(cause)
    }

    try {
      if (disposed || state !== 'finalizing') {
        throw new RecorderError('invalid-state', 'Recording was discarded while finishing.')
      }

      const metadata = fileOnly ? output : inspectWav(output.bytes)

      if (metadata.durationSeconds <= 0) {
        throw new RecorderError('empty-recording', 'The microphone produced no audio samples.')
      }

      const result: FileRecordingResult = {
        mimeType: 'audio/wav',
        durationSeconds: metadata.durationSeconds,
        sampleRate: metadata.sampleRate,
        channels: metadata.channels,
        path: output.path,
      }

      nativeStatus = { state: 'idle', durationSeconds: 0, meterLevel: null }
      state = 'idle'
      emit()
      return fileOnly ? result : { ...result, bytes: output.bytes }
    } catch (cause) {
      await One.FileSystem.delete(output.path).catch(() => {})
      if (disposed || state !== 'finalizing') {
        throw cause
      }

      throw fail(cause)
    }
  }

  offAppState = One.AppState.subscribe((appState) => {
    if (appState === 'background' && state === 'recording') {
      void pause().catch(fail)
    }
  })

  offInterruptions = One.Audio.watchInterruptions((event) => {
    if (event.type === 'began' && (state === 'recording' || state === 'paused')) {
      const wasRecording = state === 'recording'
      const pauseCapture = wasRecording ? bridge.pause(id) : Promise.resolve()

      void pauseCapture
        .then(() => {
          state = 'interrupted'
          emit()
        })
        .catch(fail)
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
      listener(snapshot())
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
      if (state !== 'idle' || busy) {
        void bridge.cancel(id)
      }

      listeners.clear()
      state = 'idle'
    },
  }
}
