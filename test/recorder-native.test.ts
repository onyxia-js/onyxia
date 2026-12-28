import { expect, mock, spyOn, test } from 'bun:test'
import { One } from 'one'
import { createNativeRecorder } from '../src/recorder/native-recorder.ts'

test('file recorder passes the limit to native capture and keeps each completed file independent', async () => {
  const watch = spyOn(One.Audio, 'watchInterruptions').mockImplementation(() => () => {})
  const subscribe = spyOn(One.AppState, 'subscribe').mockImplementation(() => () => {})
  let path = ''
  const start = mock(
    async (_id: string, uri: string, _rate: number, _channels: number, _limit: number) => {
      path = uri
    },
  )

  const stop = mock(async (_id: string, _fileOnly: boolean) => ({
    bytes: new Uint8Array(),
    path,
    sampleRate: 44100,
    channels: 1,
    durationSeconds: 2,
  }))

  const recorder = createNativeRecorder({
    fileOnly: true,
    capabilities: {
      supported: true,
      metering: true,
      pause: true,
      background: 'pauses',
      userGestureRequired: false,
    },
    permissions: { get: async () => 'granted', request: async () => 'granted' },
    bridge: {
      start,
      stop,
      pause: async () => {},
      resume: async () => {},
      cancel: async () => {},
      status: async () => ({ state: 'limited', durationSeconds: 2, meterLevel: null }),
    },
  })

  try {
    await recorder.start({ maxDurationSeconds: 2 })
    expect(start.mock.calls[0][4]).toBe(2)

    const take = await recorder.stop()

    expect(stop.mock.calls[0][1]).toBe(true)
    expect(take).not.toHaveProperty('bytes')
    expect(take.path).toBe(path)
    await recorder.start()
    expect(path).not.toBe(take.path)
    await recorder.cancel()
  } finally {
    recorder.dispose()
    watch.mockRestore()
    subscribe.mockRestore()
  }
})
