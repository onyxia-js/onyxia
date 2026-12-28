import { afterEach, expect, mock, spyOn, test } from 'bun:test'
import { One } from 'one'
import { createNativeRecorder } from '../src/recorder/native-recorder.ts'

import type { NativePermissionBridge, NativeRecording } from '../src/recorder/native-types.ts'

const cleanups: (() => void)[] = []

afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()!()
  }
})

function fixture(
  permissions: NativePermissionBridge = {
    get: async () => 'granted',
    request: async () => 'granted',
  },
) {
  const cancel = mock(async (_id: string) => {})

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
    permissions,
    bridge: {
      start,
      stop,
      pause: async () => {},
      resume: async () => {},
      cancel,
      status: async () => ({ state: 'limited', durationSeconds: 2, meterLevel: null }),
    },
  })

  cleanups.push(() => {
    recorder.dispose()
    watch.mockRestore()
    subscribe.mockRestore()
  })

  return { recorder, start, stop, cancel }
}

test('file recorder passes the limit to native capture and keeps each completed file independent', async () => {
  const { recorder, start, stop } = fixture()

  await recorder.start({ maxDurationSeconds: 2 })
  expect(start.mock.calls[0][4]).toBe(2)

  const take = await recorder.stop()

  expect(stop.mock.calls[0][1]).toBe(true)
  expect(take).not.toHaveProperty('bytes')
  expect(take.path).toBe(start.mock.calls[0][1])
  await recorder.start()
  expect(start.mock.calls[1][1]).not.toBe(take.path)
  await recorder.cancel()
})

test('cancelling during permission prevents a late native start', async () => {
  const permission = Promise.withResolvers<'granted'>()
  const requested = Promise.withResolvers<void>()
  const { recorder, start } = fixture({
    get: async () => 'undetermined',
    request: () => {
      requested.resolve()
      return permission.promise
    },
  })

  const starting = recorder.start()

  await requested.promise
  await recorder.cancel()
  permission.resolve('granted')
  await expect(starting).rejects.toMatchObject({ code: 'invalid-state' })
  expect(start).not.toHaveBeenCalled()
  expect(recorder.snapshot().state).toBe('idle')
})

test('listener failures cannot delete a completed file or skip other listeners', async () => {
  const { recorder } = fixture()
  const remove = spyOn(One.FileSystem, 'delete').mockResolvedValue(undefined)
  const report = spyOn(console, 'error').mockImplementation(() => {})

  cleanups.push(() => {
    remove.mockRestore()
    report.mockRestore()
  })

  await recorder.start()

  const states: string[] = []

  recorder.subscribe(({ state }) => {
    if (state === 'idle') {
      throw new Error('observer')
    }
  })

  recorder.subscribe(({ state }) => states.push(state))
  expect((await recorder.stop()).path).toEndWith('.wav')
  expect(states.at(-1)).toBe('idle')
  expect(remove).not.toHaveBeenCalled()
  expect(report).toHaveBeenCalledTimes(1)
})

test.each([true, false])(
  'a stale stop cannot change the replacement take (failed=%s)',
  async (failed) => {
    const { recorder, start, stop, cancel } = fixture()
    const remove = spyOn(One.FileSystem, 'delete').mockResolvedValue(undefined)

    cleanups.push(() => remove.mockRestore())

    const first = Promise.withResolvers<NativeRecording>()
    const second = Promise.withResolvers<NativeRecording>()

    stop.mockImplementationOnce(() => first.promise).mockImplementationOnce(() => second.promise)
    await recorder.start()

    const old = recorder.stop()

    await recorder.restart()

    const [oldId, oldPath] = start.mock.calls[0]
    const [id, path] = start.mock.calls[1]

    expect(id).not.toBe(oldId)

    const output = { bytes: new Uint8Array(), sampleRate: 44100, channels: 1, durationSeconds: 1 }
    const finishing = failed ? undefined : recorder.stop()

    if (failed) {
      first.reject(new Error('failed stop'))
    } else {
      first.resolve({ ...output, path: oldPath })
    }

    await expect(old).rejects.toThrow()
    expect(cancel).not.toHaveBeenCalledWith(id)
    expect(recorder.snapshot().state).toBe(failed ? 'recording' : 'finalizing')
    if (!failed) {
      expect(remove).toHaveBeenCalledWith(oldPath)
    }

    second.resolve({ ...output, path })
    expect((await (finishing ?? recorder.stop())).path).toBe(path)
    expect(remove).not.toHaveBeenCalledWith(path)
  },
)

test('a failed cancellation can retry cleanup without reviving the take', async () => {
  const { recorder, start, cancel } = fixture()

  await recorder.start()
  cancel.mockRejectedValueOnce(new Error('busy'))
  await expect(recorder.cancel()).rejects.toMatchObject({ code: 'capture-failed' })
  expect(recorder.snapshot().state).toBe('error')
  await recorder.cancel()
  expect(cancel.mock.calls[1][0]).toBe(start.mock.calls[0][0])
  expect(recorder.snapshot().state).toBe('idle')
})
