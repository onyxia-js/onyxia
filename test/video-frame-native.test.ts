import { beforeEach, expect, mock, test } from 'bun:test'

const result = { code: 'ok', bytes: new Uint8Array([1, 2]), width: 360, height: 640 }
const extract = mock(async (..._args: [string, number, number, number, number]) => result)

mock.module('../dist/video-frame/native/android/VideoFrameAndroid.kt', () => ({
  VideoFrameAndroid: { extract },
}))

// Bun doesn't select One's platform suffixes. Exercise the built public entry with Android selected.
const android = await import('../dist/video-frame/backend.android.js')

mock.module('../dist/video-frame/backend.js', () => android)

const { extractVideoFrame, VideoFrameError } = await import('../dist/video-frame/index.js')
const options = {
  source: { uri: 'file:///movies/a%20b+%23%25.mp4' },
  timeMs: 0,
  maxWidth: 640,
  maxHeight: 640,
}

beforeEach(() => extract.mockClear())

test('Android forwards a once-decoded path, bounds, timestamp and JPEG quality', async () => {
  const frame = await extractVideoFrame(options)

  expect(extract).toHaveBeenCalledWith('/movies/a b+#%.mp4', 0, 640, 640, 0.85)
  expect(frame).toEqual({
    bytes: result.bytes,
    width: 360,
    height: 640,
    mimeType: 'image/jpeg',
  })

  expect(frame.actualTimeMs).toBeUndefined()

  await extractVideoFrame({
    ...options,
    source: { uri: 'file:/a%252Fb.mp4' },
    timeMs: 12.5,
    maxHeight: 320,
    quality: 0,
  })

  expect(extract).toHaveBeenLastCalledWith('/a%2Fb.mp4', 12.5, 640, 320, 0)
})

test('Android rejects nonlocal and ambiguous inputs before opening a file', async () => {
  for (const uri of [
    '/path',
    'https://example.invalid/file',
    'content://media/file',
    'file:relative',
    'file://remote/file',
    'file:////remote/file',
    'file:///a?query',
    'file:///a#fragment',
    'file:///a\\b',
    'file:///a%2fb',
    'file:///a%00b',
    'file:///a%zz',
  ]) {
    await expect(extractVideoFrame({ ...options, source: { uri } })).rejects.toMatchObject({
      code: 'invalid-argument',
    })
  }

  await expect(
    extractVideoFrame({ ...options, source: { blob: new Blob() } }),
  ).rejects.toMatchObject({ code: 'invalid-argument' })

  expect(extract).not.toHaveBeenCalled()
})

test('Android maps extraction failures to stable VideoFrameError codes', async () => {
  for (const code of [
    'source-unavailable',
    'time-out-of-range',
    'decode-failed',
    'encode-failed',
  ]) {
    extract.mockResolvedValueOnce({ ...result, code })

    const request = extractVideoFrame(options)

    await expect(request).rejects.toBeInstanceOf(VideoFrameError)
    await expect(request).rejects.toMatchObject({ code })
  }

  extract.mockRejectedValueOnce(new Error('bridge failed'))
  await expect(extractVideoFrame(options)).rejects.toMatchObject({ code: 'decode-failed' })
})

test('Android skips pre-aborted work and discards a late result after a restart', async () => {
  const controller = new AbortController()
  const pending = Promise.withResolvers<typeof result>()

  extract.mockImplementationOnce(() => pending.promise)

  const request = extractVideoFrame({ ...options, signal: controller.signal })

  controller.abort()
  await expect(extractVideoFrame({ ...options, signal: controller.signal })).rejects.toMatchObject({
    name: 'AbortError',
  })

  expect(extract).toHaveBeenCalledTimes(1)
  await expect(extractVideoFrame(options)).resolves.toMatchObject({ width: 360 })
  pending.resolve(result)
  await expect(request).rejects.toMatchObject({ name: 'AbortError' })
})

test('the built Apple adapter preserves the decoded timestamp', async () => {
  mock.module('../dist/video-frame/native/OnyxiaVideoFrame/VideoFrame.swift', () => ({
    OnyxiaVideoFrame: { extract: async () => ({ ...result, actualTimeMs: 33.5 }) },
  }))

  const { extractFrame: extractAppleFrame } = await import('../dist/video-frame/backend.ios.js')

  expect(await extractAppleFrame(options)).toEqual({
    bytes: result.bytes,
    mimeType: 'image/jpeg',
    width: 360,
    height: 640,
    actualTimeMs: 33.5,
  })
})
