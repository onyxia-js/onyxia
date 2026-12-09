import { expect, test } from 'bun:test'
import { serveVideo } from '../sandbox/scripts/iroh-video-server.ts'

test('native playback can request a byte range while the video is still arriving', async () => {
  const video = new TransformStream<Uint8Array>()
  const writer = video.writable.getWriter()
  const signal = new AbortController()
  let dispose: (() => void) | undefined
  const address = Promise.withResolvers<string>()
  const transfer = serveVideo(
    video.readable,
    5,
    signal.signal,
    (url, close) => {
      dispose = close
      address.resolve(url)
    },
  )

  try {
    const url = await address.promise
    const response = fetch(url, { headers: { Range: 'bytes=1-3' } })

    await writer.write(Uint8Array.of(0, 1))

    const partial = await response

    expect(partial.status).toBe(206)
    expect(partial.headers.get('Content-Range')).toBe('bytes 1-3/5')

    const reader = partial.body?.getReader()

    expect((await reader?.read())?.value).toEqual(Uint8Array.of(1))

    await writer.write(Uint8Array.of(2, 3, 4))
    await writer.close()
    await transfer

    expect((await reader?.read())?.value).toEqual(Uint8Array.of(2, 3))
    expect((await reader?.read())?.done).toBe(true)
    expect((await fetch(new URL('/unapproved.mp4', url))).status).toBe(404)
  } finally {
    signal.abort()
    dispose?.()
  }
})
