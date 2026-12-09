// Native players request byte ranges. Serve only the approved clip on loopback;
// the unguessable path keeps other local clients from fetching it accidentally.
export async function serveVideo(
  source: ReadableStream<Uint8Array>,
  size: number,
  signal: AbortSignal,
  show: (url: string, dispose: () => void) => void,
) {
  const bytes = new Uint8Array(size)
  let received = 0
  let stopped = false
  let updated = Promise.withResolvers<void>()
  const path = `/${crypto.randomUUID()}.mp4`

  function notify() {
    updated.resolve()
    updated = Promise.withResolvers<void>()
  }

  const server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(request) {
      if (new URL(request.url).pathname !== path)
        return new Response(null, { status: 404 })
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405 })
      }

      const range = request.headers.get('range')
      const bounds = range && parseRange(range, size)
      if (range && !bounds) {
        return new Response(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${size}` },
        })
      }

      const [start, end] = bounds || [0, size]
      const headers: Record<string, string> = {
        'Accept-Ranges': 'bytes',
        'Content-Length': String(end - start),
        'Content-Type': 'video/mp4',
        'Cache-Control': 'no-store',
      }
      if (bounds) headers['Content-Range'] = `bytes ${start}-${end - 1}/${size}`

      let offset = start
      let cancelled = false
      const body =
        request.method === 'HEAD'
          ? null
          : new ReadableStream<Uint8Array>({
              async pull(controller) {
                while (
                  offset < end &&
                  offset >= received &&
                  !stopped &&
                  !cancelled
                ) {
                  await updated.promise
                }
                if (cancelled) return
                if (offset === end) {
                  controller.close()
                } else if (stopped) {
                  controller.error(new Error('The video stream ended.'))
                } else {
                  const next = Math.min(end, received, offset + 64 * 1024)
                  controller.enqueue(bytes.subarray(offset, next))
                  offset = next
                }
              },
              cancel() {
                cancelled = true
                notify()
              },
            })
      return new Response(body, { status: bounds ? 206 : 200, headers })
    },
  })
  function dispose() {
    if (stopped) return
    stopped = true
    notify()
    void server.stop(true)
  }

  const reader = source.getReader()
  signal.addEventListener('abort', dispose, { once: true })
  try {
    signal.throwIfAborted()
    show(`http://127.0.0.1:${server.port}${path}`, dispose)
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      bytes.set(chunk.value, received)
      received += chunk.value.length
      notify()
    }
  } catch (error) {
    dispose()
    throw error
  } finally {
    reader.releaseLock()
    signal.removeEventListener('abort', dispose)
  }
}

function parseRange(range: string, size: number): [number, number] | undefined {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || size === 0) return
  const [, first, last] = match
  if (!first) {
    const length = Number(last)
    if (length > 0) return [Math.max(0, size - length), size]
    return
  }
  const start = Number(first)
  const end = last ? Math.min(Number(last) + 1, size) : size
  if (start < end) return [start, end]
}
