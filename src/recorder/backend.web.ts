import { openRecordingFile } from './file-output.web.js'
import { One } from 'one'
import { encodeWav } from 'onyxia/recorder/wav.js'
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

const workletSource = `class OnyxiaRecorderTap extends AudioWorkletProcessor {
  process(inputs) {
    const channels = inputs[0]
    if (channels && channels.length && channels[0].length) {
      this.port.postMessage(channels.map((channel) => channel.slice()))
    }
    return true
  }
}
registerProcessor('onyxia-recorder-tap', OnyxiaRecorderTap)`

const available = () =>
  typeof navigator !== 'undefined' &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof AudioContext !== 'undefined'

const mapError = (cause: unknown): RecorderPermissionState => {
  const name = typeof cause === 'object' && cause && 'name' in cause ? cause.name : undefined

  if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
    return 'denied'
  }

  if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError') {
    return 'unavailable'
  }

  if (name === 'NotSupportedError' || name === 'TypeError') {
    return 'unsupported'
  }

  return 'denied'
}

export const backend = {
  capabilities: (): RecorderCapabilities => ({
    supported: available(),
    pause: true,
    metering: true,
    userGestureRequired: true,
    background: 'pauses',
    reason: available()
      ? 'Recording pauses when the page is hidden; resume it explicitly in the foreground.'
      : 'This browser does not expose getUserMedia and AudioContext.',
  }),
  create: (fileOnly = false): AudioRecorder<RecordingResult | FileRecordingResult> => {
    let file: Awaited<ReturnType<typeof openRecordingFile>> | undefined
    const listeners = new Set<(snapshot: RecorderSnapshot) => void>()
    let audioContext: AudioContext | undefined
    let stream: MediaStream | undefined
    let source: MediaStreamAudioSourceNode | undefined
    let tap: AudioNode | undefined
    let sink: GainNode | undefined
    let chunks: Float32Array[][] = [[], []]
    let frames = 0
    let state: RecorderState = 'idle'
    let permission: RecorderPermissionState = 'undetermined'
    let meterLevel: number | null = null
    let error: RecorderError | undefined
    let options: ReturnType<typeof resolveRecorderOptions> = { sampleRate: 44100, channels: 1 }
    let opening = false
    let disposed = false
    let timer: ReturnType<typeof setInterval> | undefined
    let offAppState: (() => void) | undefined

    const assertActive = () => {
      if (disposed) {
        throw new RecorderError('disposed', 'This recorder has been disposed.')
      }
    }

    const snapshot = (): RecorderSnapshot => ({
      state,
      permission,
      durationSeconds: frames / (audioContext?.sampleRate ?? options.sampleRate),
      meterLevel,
      error,
    })

    const emit = () => {
      const current = snapshot()

      for (const listener of listeners) {
        listener(current)
      }
    }

    const append = (input: Float32Array[]) => {
      if (state !== 'recording' || !input.length) {
        return
      }

      const rate = audioContext?.sampleRate ?? options.sampleRate
      const limit = options.maxDurationSeconds
        ? Math.floor(options.maxDurationSeconds * rate)
        : Infinity

      const count = Math.min(input[0].length, limit - frames)
      const block: Float32Array[] = []

      if (options.channels === 1) {
        const mono = new Float32Array(count)

        for (const channel of input) {
          for (let index = 0; index < count; index++) {
            mono[index] += channel[index] / input.length
          }
        }

        block.push(mono)
      } else {
        block.push(input[0].subarray(0, count), (input[1] ?? input[0]).subarray(0, count))
      }

      if (file) {
        file.append(encodeWav(block, rate).subarray(44))
        if (state !== 'recording') {
          return
        }
      } else {
        block.forEach((samples, index) => chunks[index].push(samples))
      }

      frames += count
      if (frames >= limit) {
        detach(true)
        state = 'limited'
        emit()
        return
      }

      let peak = 0

      for (const channel of input) {
        for (let index = 0; index < channel.length; index++) {
          peak = Math.max(peak, Math.abs(channel[index]))
        }
      }

      meterLevel = Math.min(1, peak)
    }

    const detach = (stopTracks: boolean) => {
      try {
        source?.disconnect()
        tap?.disconnect()
        sink?.disconnect()
      } catch {
        /* Nodes may already be disconnected. */
      }

      source = undefined
      tap = undefined
      sink = undefined
      if (stopTracks) {
        for (const track of stream?.getTracks() ?? []) {
          track.stop()
        }

        stream = undefined
      }

      meterLevel = null
    }

    const acquire = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: options.channels },
        })
      } catch (cause) {
        const status = mapError(cause)

        permission = status

        const code =
          status === 'denied'
            ? 'permission-denied'
            : status === 'unavailable'
              ? 'microphone-unavailable'
              : 'capture-failed'

        throw new RecorderError(code, `Could not open the microphone (${status}).`, { cause })
      }

      assertActive()
      permission = 'granted'

      const track = stream.getAudioTracks()[0]

      if (!track) {
        throw new RecorderError(
          'microphone-unavailable',
          'The microphone stream has no audio track.',
        )
      }

      track.addEventListener('mute', () => {
        if (state === 'recording' || state === 'paused') {
          state = 'interrupted'
          emit()
        }
      })

      track.addEventListener('unmute', () => {
        if (state === 'interrupted') {
          state = 'paused'
          emit()
        }
      })

      track.addEventListener('ended', () => {
        if (state === 'recording' || state === 'paused' || state === 'interrupted') {
          detach(true)
          state = 'interrupted'
          emit()
        }
      })
    }

    const connect = async () => {
      if (!stream) {
        await acquire()
      }

      audioContext ??= (() => {
        try {
          return new AudioContext({ sampleRate: options.sampleRate })
        } catch {
          return new AudioContext()
        }
      })()

      await audioContext.resume()

      const activeStream = stream

      if (!activeStream) {
        throw new RecorderError('microphone-unavailable', 'The microphone stream is not available.')
      }

      source = audioContext.createMediaStreamSource(activeStream)
      if (audioContext.audioWorklet) {
        const blob = new Blob([workletSource], {
          type: 'application/javascript',
        })

        const url = URL.createObjectURL(blob)

        try {
          await audioContext.audioWorklet.addModule(url)
        } finally {
          URL.revokeObjectURL(url)
        }

        assertActive()

        const node = new AudioWorkletNode(audioContext, 'onyxia-recorder-tap')

        node.port.onmessage = (event: MessageEvent<Float32Array[]>) => append(event.data)

        tap = node
      } else if ('createScriptProcessor' in audioContext) {
        const node = audioContext.createScriptProcessor(4096, options.channels, options.channels)

        node.onaudioprocess = (event) => {
          const channels: Float32Array[] = []

          for (let index = 0; index < event.inputBuffer.numberOfChannels; index++) {
            channels.push(event.inputBuffer.getChannelData(index).slice())
          }

          append(channels)
        }

        tap = node
      } else {
        throw new RecorderError('unsupported', 'This browser has no supported audio capture node.')
      }

      sink = audioContext.createGain()
      sink.gain.value = 0

      const sourceNode = source
      const tapNode = tap

      if (!sourceNode || !tapNode) {
        throw new RecorderError(
          'capture-failed',
          'The microphone audio graph could not be connected.',
        )
      }

      sourceNode.connect(tapNode)
      tapNode.connect(sink)
      sink.connect(audioContext.destination)
      permission = 'granted'
    }

    const fail = (cause: unknown): RecorderError => {
      const failure =
        cause instanceof RecorderError
          ? cause
          : new RecorderError('capture-failed', 'Microphone capture failed.', {
              cause,
            })

      detach(true)
      void file?.discard()
      file = undefined
      state = 'error'
      error = failure
      emit()
      return failure
    }

    const requestPermission = async (): Promise<RecorderPermissionState> => {
      assertActive()
      if (!available()) {
        permission = 'unsupported'
        return permission
      }

      try {
        const temporary = await navigator.mediaDevices.getUserMedia({
          audio: true,
        })

        for (const track of temporary.getTracks()) {
          track.stop()
        }

        assertActive()
        permission = 'granted'
      } catch (cause) {
        if (cause instanceof RecorderError) {
          throw cause
        }

        permission = mapError(cause)
      }

      emit()
      return permission
    }

    const start = async (next?: RecorderOptions) => {
      assertActive()
      if (state !== 'idle' || opening) {
        throw new RecorderError(
          'invalid-state',
          `Cannot start while ${opening ? 'starting' : state}.`,
        )
      }

      if (!available()) {
        throw fail(
          new RecorderError('unsupported', 'This browser cannot capture microphone audio.'),
        )
      }

      const nextOptions = resolveRecorderOptions(options, next)

      opening = true
      state = 'starting'
      emit()
      options = nextOptions

      chunks = [[], []]
      frames = 0
      error = undefined
      try {
        if (fileOnly) {
          const opened = await openRecordingFile(fail)

          if (disposed || state !== 'starting') {
            await opened.discard()
            throw new RecorderError('invalid-state', 'Recording was discarded while opening.')
          }

          file = opened
        }

        assertActive()
        await connect()
        assertActive()
        if (state !== 'starting') {
          detach(true)
          throw new RecorderError('invalid-state', 'Recording was cancelled.')
        }

        if (One.AppState.current() === 'background') {
          detach(true)
          state = 'paused'
        } else {
          state = 'recording'
        }

        emit()
      } catch (cause) {
        if (state !== 'starting') {
          detach(true)
          throw cause
        }

        throw fail(cause)
      } finally {
        opening = false
      }
    }

    const pause = async () => {
      assertActive()
      if (state !== 'recording') {
        throw new RecorderError('invalid-state', `Cannot pause while ${state}.`)
      }

      detach(true)
      state = 'paused'
      emit()
    }

    const resume = async () => {
      assertActive()
      if (state !== 'paused' && state !== 'interrupted') {
        throw new RecorderError('invalid-state', `Cannot resume while ${state}.`)
      }

      try {
        await connect()
        state = 'recording'
        emit()
      } catch (cause) {
        throw fail(cause)
      }
    }

    const cancel = async () => {
      assertActive()
      detach(true)
      await file?.discard()
      file = undefined
      chunks = [[], []]
      frames = 0
      error = undefined
      state = 'idle'
      emit()
    }

    const stop = async (): Promise<RecordingResult | FileRecordingResult> => {
      assertActive()
      if (!['recording', 'paused', 'limited', 'interrupted'].includes(state)) {
        throw new RecorderError('invalid-state', `Cannot stop while ${state}.`)
      }

      detach(true)
      if (!frames) {
        throw fail(new RecorderError('empty-recording', 'No microphone samples were captured.'))
      }

      const sampleRate = audioContext?.sampleRate ?? options.sampleRate

      if (file) {
        const output = file
        const durationSeconds = frames / sampleRate

        state = 'finalizing'
        emit()
        try {
          const path = await output.finish(sampleRate, options.channels)

          if (disposed || file !== output) {
            await One.FileSystem.delete(path)
            throw new RecorderError('disposed', 'Recording was discarded while finishing.')
          }

          file = undefined
          frames = 0
          state = 'idle'
          emit()
          return {
            mimeType: 'audio/wav',
            path,
            durationSeconds,
            sampleRate,
            channels: options.channels,
          }
        } catch (cause) {
          if (file !== output) {
            throw cause
          }

          throw fail(cause)
        }
      }

      const channels = chunks.slice(0, options.channels).map((parts) => {
        const output = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0))

        let offset = 0

        for (const part of parts) {
          output.set(part, offset)
          offset += part.length
        }

        return output
      })

      const bytes = encodeWav(channels, sampleRate)
      const result: RecordingResult = {
        mimeType: 'audio/wav',
        bytes,
        sampleRate,
        channels: options.channels,
        durationSeconds: frames / sampleRate,
      }

      chunks = [[], []]
      frames = 0
      state = 'idle'
      emit()
      return result
    }

    offAppState = One.AppState.subscribe((appState) => {
      if (appState === 'background' && state === 'recording') {
        void pause().catch((cause) => fail(cause))
      }
    })

    return {
      capabilities: () => backend.capabilities(),
      snapshot,
      subscribe(listener) {
        assertActive()
        listeners.add(listener)
        listener(snapshot())
        timer ??= setInterval(() => {
          if (state === 'recording') {
            emit()
          }
        }, 200)

        return () => {
          listeners.delete(listener)
          if (!listeners.size && timer) {
            clearInterval(timer)
            timer = undefined
          }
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
        void file?.discard()
        file = undefined
        chunks = [[], []]
        detach(true)
        void audioContext?.close()
        audioContext = undefined
        offAppState?.()
        offAppState = undefined
        if (timer) {
          clearInterval(timer)
        }

        timer = undefined
        listeners.clear()
        state = 'idle'
      },
    }
  },
}
