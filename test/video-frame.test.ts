import { afterEach, expect, test } from 'bun:test'
import { VideoFrameError } from '../src/video-frame/types.ts'
import { extractWebFrame } from '../src/video-frame/web.ts'

const originalDocument = globalThis.document
const videoSource = { uri: 'blob:test' }

class FakeVideo extends EventTarget {
  preload = ''
  duration = 2
  videoWidth = 1920
  videoHeight = 1080
  readyState = 2
  private position = 0
  set src(_value: string) {
    queueMicrotask(() => this.dispatchEvent(new Event('loadedmetadata')))
  }
  set currentTime(value: number) {
    this.position = value
    queueMicrotask(() => this.dispatchEvent(new Event('seeked')))
  }
  get currentTime() {
    return this.position
  }
  removeAttribute() {}
  load() {}
}

function setup(video = new FakeVideo()) {
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage() {} }),
    toBlob: (callback: (blob: Blob) => void) =>
      callback(new Blob(['jpeg'], { type: 'image/jpeg' })),
  }

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: (tag: string) => (tag === 'video' ? video : canvas),
    },
  })

  return canvas
}

afterEach(() =>
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: originalDocument,
  }),
)

test('extracts bounded JPEG bytes at a selected time', async () => {
  const canvas = setup()
  const frame = await extractWebFrame({
    source: videoSource,
    timeMs: 500,
    maxWidth: 640,
    maxHeight: 640,
  })

  expect([canvas.width, canvas.height]).toEqual([640, 360])
  expect(frame.bytes).toEqual(new TextEncoder().encode('jpeg'))
  expect(frame.actualTimeMs).toBeUndefined()
})

test('extracts at zero without waiting for a seek', async () => {
  setup()

  const frame = await extractWebFrame({
    source: videoSource,
    timeMs: 0,
    maxWidth: 4000,
    maxHeight: 4000,
  })

  expect([frame.width, frame.height]).toEqual([1920, 1080])
})

test('rejects time outside duration and cancellation', async () => {
  setup()
  await expect(
    extractWebFrame({
      source: videoSource,
      timeMs: 2000,
      maxWidth: 1,
      maxHeight: 1,
    }),
  ).rejects.toMatchObject({ code: 'time-out-of-range' })

  const controller = new AbortController()

  controller.abort()
  await expect(
    extractWebFrame({
      source: videoSource,
      timeMs: 0,
      maxWidth: 1,
      maxHeight: 1,
      signal: controller.signal,
    }),
  ).rejects.toMatchObject({ name: 'AbortError' })

  expect(new VideoFrameError('decode-failed', 'failed').code).toBe(
    'decode-failed',
  )
})

test('cancels while waiting for the video to load', async () => {
  class PendingVideo extends FakeVideo {
    override set src(_value: string) {}
  }

  setup(new PendingVideo())

  const controller = new AbortController()
  const pending = extractWebFrame({
    source: videoSource,
    timeMs: 500,
    maxWidth: 100,
    maxHeight: 100,
    signal: controller.signal,
  })

  controller.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
})
