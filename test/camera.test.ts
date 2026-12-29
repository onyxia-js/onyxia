import { expect, test } from 'bun:test'
import type { CameraHandle } from 'one'
import { type CameraRecording, createCameraSession } from '../src/camera/index'

function cameraHandle(overrides: Partial<CameraHandle> = {}) {
  return {
    takePicture: async () => ({
      uri: 'file:///photo.jpg',
      width: 10,
      height: 10,
      format: 'jpg' as const,
    }),
    startRecording: async () => ({ finished: new Promise<CameraRecording>(() => {}) }),
    stopRecording: async () => ({
      uri: 'file:///clip.mp4',
      duration: 1,
      width: 10,
      height: 10,
    }),
    ...overrides,
  } as CameraHandle
}

test('camera session observes recording and joins concurrent stops', async () => {
  let stopCount = 0
  const session = createCameraSession(
    cameraHandle({
      stopRecording: async () => {
        stopCount += 1
        await Bun.sleep(5)
        return { uri: 'file:///clip.mp4', duration: 1, width: 10, height: 10 }
      },
    }),
  )

  const states: string[] = []
  const unsubscribe = session.subscribe(({ state }) => states.push(state))

  await session.startRecording()
  expect(session.snapshot().state).toBe('recording')

  await Bun.sleep(220)
  expect(session.snapshot().elapsedSeconds).toBeGreaterThan(0)

  let joined: Promise<CameraRecording> | undefined

  session.subscribe(({ state }) => {
    if (state === 'stopping') {
      joined = session.stopRecording()
    }
  })

  const first = session.stopRecording()

  expect(joined).toBe(first)

  const second = session.stopRecording()

  expect(first).toBe(second)
  expect(await first).toMatchObject({ uri: 'file:///clip.mp4' })
  expect(stopCount).toBe(1)
  expect(session.snapshot()).toMatchObject({
    state: 'completed',
    recording: { uri: 'file:///clip.mp4' },
  })

  expect(states.slice(0, 3)).toEqual(['idle', 'starting', 'recording'])
  expect(states.slice(-2)).toEqual(['stopping', 'completed'])

  unsubscribe()
  session.reset()
  expect(session.snapshot().state).toBe('idle')
  await session.dispose()
  expect(session.snapshot().state).toBe('disposed')
})

test('camera session records startup failures and can reset them', async () => {
  const session = createCameraSession(
    cameraHandle({
      startRecording: async () => {
        throw new Error('denied')
      },
    }),
  )

  await expect(session.startRecording()).rejects.toThrow('denied')
  expect(session.snapshot().state).toBe('failed')
  expect(session.snapshot().error?.message).toBe('denied')

  session.reset()
  expect(session.snapshot()).toMatchObject({ state: 'idle', elapsedSeconds: 0 })
  await session.dispose()
})

test('disposing a recording session stops the active One take', async () => {
  let stopped = false
  const session = createCameraSession(
    cameraHandle({
      stopRecording: async () => {
        stopped = true
        return { uri: 'file:///clip.mp4', duration: 1, width: 10, height: 10 }
      },
    }),
  )

  await session.startRecording()
  await session.dispose()
  expect(stopped).toBe(true)
  expect(session.snapshot().state).toBe('disposed')
})

test('host completion settles the session and a later stop returns the same recording', async () => {
  const take = Promise.withResolvers<CameraRecording>()
  const session = createCameraSession(
    cameraHandle({ startRecording: async () => ({ finished: take.promise }) }),
  )

  const recording = { uri: 'file:///ended.mp4', duration: 2, width: 10, height: 10 }

  await session.startRecording()
  take.resolve(recording)
  await take.promise
  expect(session.snapshot()).toMatchObject({ state: 'completed', recording })
  expect(await session.stopRecording()).toBe(recording)
})

test('a late host failure cannot end the next recording', async () => {
  const first = Promise.withResolvers<CameraRecording>()
  const second = Promise.withResolvers<CameraRecording>()
  const takes = [first, second]
  const session = createCameraSession(
    cameraHandle({ startRecording: async () => ({ finished: takes.shift()!.promise }) }),
  )

  await session.startRecording()
  await session.stopRecording()
  session.reset()
  await session.startRecording()
  first.reject(new Error('stale'))
  await Promise.resolve()
  expect(session.snapshot().state).toBe('recording')
  second.reject(new Error('interrupted'))
  await Promise.resolve()
  expect(session.snapshot().state).toBe('failed')
  await expect(session.stopRecording()).rejects.toThrow('interrupted')
})

test('disposing from the starting notification prevents host capture', async () => {
  let starts = 0
  const session = createCameraSession(
    cameraHandle({
      startRecording: async () => {
        starts++
        return { finished: new Promise<CameraRecording>(() => {}) }
      },
    }),
  )

  session.subscribe(({ state }) => {
    if (state === 'starting') {
      void session.dispose()
    }
  })

  await expect(session.startRecording()).rejects.toThrow('Camera session is disposed')
  expect(starts).toBe(0)
  expect(session.snapshot().state).toBe('disposed')
})

test('disposal waits for a pending host start and stops it once', async () => {
  const gate = Promise.withResolvers<void>()
  let stops = 0
  const session = createCameraSession(
    cameraHandle({
      async startRecording() {
        await gate.promise
        return { finished: new Promise<CameraRecording>(() => {}) }
      },
      async stopRecording() {
        stops++
        return { uri: 'file:///take.mp4', duration: 1, width: 10, height: 10 }
      },
    }),
  )

  const starting = session.startRecording()
  const disposing = session.dispose()

  gate.resolve()
  await Promise.all([starting, disposing])
  expect(stops).toBe(1)
  expect(session.snapshot().state).toBe('disposed')
})
