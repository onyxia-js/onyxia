import { encodeBytes } from './iroh-base64'
import { desktopIrohURL } from './iroh-desktop-url'

export async function watchDesktopVideo(
  source: ReadableStream<Uint8Array>,
  size: number,
  signal: AbortSignal,
  show: (url: string, dispose: () => void) => void,
) {
  const peer = desktopIrohURL()
  if (!peer)
    throw new Error('Start the sandbox with its desktop Iroh transport.')
  signal.throwIfAborted()
  const url = new URL(peer)
  url.searchParams.set('video', String(size))
  const socket = new WebSocket(url.href)
  let reply = Promise.withResolvers<string>()
  const dispose = () => socket.close()
  const fail = () =>
    reply.reject(new Error('The desktop video transport closed.'))
  socket.onerror = fail
  socket.onclose = fail
  socket.onmessage = ({ data }) => reply.resolve(String(data))
  const reader = source.getReader()

  async function send(message: string) {
    signal.throwIfAborted()
    reply = Promise.withResolvers<string>()
    socket.send(message)
    if ((await reply.promise) !== 'ok')
      throw new Error('The desktop video could not be buffered.')
  }

  signal.addEventListener('abort', dispose, { once: true })
  try {
    show(await reply.promise, dispose)
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      await send(encodeBytes(chunk.value))
    }
    await send('end')
  } catch (error) {
    dispose()
    throw error
  } finally {
    signal.removeEventListener('abort', dispose)
    reader.releaseLock()
  }
}
