import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { One } from 'one'
import { backend } from '../dist/recorder/backend.web.js'
import { inspectWav } from '../src/recorder/wav.ts'

const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')

const originalAudioContext = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext')

const appStateSubscription = spyOn(One.AppState, 'subscribe').mockImplementation(() => () => {})

afterEach(() => {
  appStateSubscription.mockClear()
  if (originalNavigator) {
    Object.defineProperty(globalThis, 'navigator', originalNavigator)
  } else {
    Reflect.deleteProperty(globalThis, 'navigator')
  }

  if (originalAudioContext) {
    Object.defineProperty(globalThis, 'AudioContext', originalAudioContext)
  } else {
    Reflect.deleteProperty(globalThis, 'AudioContext')
  }
})

test('web recorder captures, pauses, resumes, and returns a WAV take', async () => {
  let processor: { onaudioprocess: ((event: unknown) => void) | null } | undefined

  let microphoneRequests = 0
  const track = () => ({
    addEventListener: mock(() => {}),
    stop: mock(() => {}),
  })

  const fakeNavigator = {
    mediaDevices: {
      getUserMedia: mock(async () => {
        microphoneRequests++

        const input = track()

        return { getAudioTracks: () => [input], getTracks: () => [input] }
      }),
    },
  }

  class FakeAudioContext {
    sampleRate: number
    destination = {}
    constructor(options?: { sampleRate?: number }) {
      this.sampleRate = options?.sampleRate ?? 48_000
    }
    createMediaStreamSource() {
      return { connect: mock(() => {}), disconnect: mock(() => {}) }
    }
    createScriptProcessor() {
      processor = {
        onaudioprocess: null,
        connect: mock(() => {}),
        disconnect: mock(() => {}),
      }

      return processor
    }
    createGain() {
      return {
        gain: { value: 1 },
        connect: mock(() => {}),
        disconnect: mock(() => {}),
      }
    }
    async resume() {}
    async close() {}
  }

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: fakeNavigator,
  })

  Object.defineProperty(globalThis, 'AudioContext', {
    configurable: true,
    value: FakeAudioContext,
  })

  const recorder = backend.create()

  await recorder.start({ sampleRate: 48_000 })
  expect(recorder.snapshot().state).toBe('recording')
  processor?.onaudioprocess?.({
    inputBuffer: {
      numberOfChannels: 1,
      getChannelData: () => new Float32Array([0.25, -0.25]),
    },
  })

  await recorder.pause()
  expect(recorder.snapshot().state).toBe('paused')
  await recorder.resume()
  processor?.onaudioprocess?.({
    inputBuffer: {
      numberOfChannels: 1,
      getChannelData: () => new Float32Array([0.5, -0.5]),
    },
  })

  const result = await recorder.stop()

  expect(microphoneRequests).toBe(2)
  expect(result.mimeType).toBe('audio/wav')
  expect(inspectWav(result.bytes)).toEqual({
    sampleRate: 48_000,
    channels: 1,
    durationSeconds: 4 / 48_000,
  })

  expect(result.durationSeconds).toBe(4 / 48_000)
  recorder.dispose()

  const wav = new Uint8Array(44 + 48 * 2)
  const removeEntry = mock(async () => {})
  const directory = {
    getDirectoryHandle: async () => directory,
    removeEntry,
    getFileHandle: async () => ({
      createWritable: async () => ({
        async write({ position, data }: { position: number; data: Uint8Array }) {
          wav.set(data, position)
        },
        async close() {},
        async abort() {},
      }),
    }),
  }

  Object.assign(fakeNavigator, { storage: { getDirectory: async () => directory } })

  const fileRecorder = backend.create(true)

  await fileRecorder.start({ sampleRate: 48000, maxDurationSeconds: 0.001 })
  for (const count of [32, 32, 32]) {
    processor?.onaudioprocess?.({
      inputBuffer: { numberOfChannels: 1, getChannelData: () => new Float32Array(count).fill(0.5) },
    })
  }

  expect(fileRecorder.snapshot().state).toBe('limited')

  const take = await fileRecorder.stop()

  expect(take.path).toEndWith('.wav')
  expect(take).not.toHaveProperty('bytes')
  expect(inspectWav(wav).durationSeconds).toBe(0.001)
  expect(wav[139]).toBeGreaterThan(0)
  expect(removeEntry).not.toHaveBeenCalled()
  await fileRecorder.start()
  await fileRecorder.cancel()
  expect(removeEntry).toHaveBeenCalledTimes(1)
  fileRecorder.dispose()

  const resumed = backend.create()

  await resumed.start()
  await resumed.pause()

  const late = track()
  const gate =
    Promise.withResolvers<Awaited<ReturnType<typeof fakeNavigator.mediaDevices.getUserMedia>>>()

  fakeNavigator.mediaDevices.getUserMedia.mockImplementationOnce(() => gate.promise)

  const pending = resumed.resume()

  await resumed.cancel()
  expect(resumed.snapshot().state).toBe('idle')
  await resumed.start()
  gate.resolve({ getAudioTracks: () => [late], getTracks: () => [late] })
  await expect(pending).rejects.toMatchObject({ code: 'invalid-state' })
  expect(late.stop).toHaveBeenCalledTimes(1)
  expect(resumed.snapshot().state).toBe('recording')
  await resumed.cancel()
  resumed.dispose()
})

test('disposing during a browser permission request stops a late microphone stream', async () => {
  type FakeStream = {
    getAudioTracks: () => { stop: () => void }[]
    getTracks: () => { stop: () => void }[]
  }

  let resolveStream: ((stream: FakeStream) => void) | undefined
  const stopTrack = mock(() => {})
  const fakeNavigator = {
    mediaDevices: {
      getUserMedia: mock(
        () =>
          new Promise<FakeStream>((resolve) => {
            resolveStream = resolve
          }),
      ),
    },
  }

  class FakeAudioContext {
    sampleRate = 48_000
    destination = {}
    async resume() {}
    async close() {}
  }

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: fakeNavigator,
  })

  Object.defineProperty(globalThis, 'AudioContext', {
    configurable: true,
    value: FakeAudioContext,
  })

  const recorder = backend.create()
  const starting = recorder.start()

  recorder.dispose()

  const tracks = [{ stop: stopTrack }]

  resolveStream?.({ getAudioTracks: () => tracks, getTracks: () => tracks })

  await expect(starting).rejects.toMatchObject({ code: 'disposed' })
  expect(stopTrack).toHaveBeenCalled()
})
