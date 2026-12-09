import { serveVideo } from './iroh-video-server'
import { buildIrohPeerScript } from '../iroh-wasm-plugin'

const command = Bun.argv.slice(2)
if (command.length === 0) {
  throw new Error('Pass a command to build and launch the desktop sandbox.')
}

const script = await buildIrohPeerScript()
const worker = `
  const input = console[Symbol.asyncIterator]();
  globalThis.ReactNativeWebView = { postMessage: (message) => console.log(message) };
  eval((await input.next()).value);
  for await (const line of input) {
    void globalThis.irohRPC(...JSON.parse(line));
  }
`
const path = '/' + crypto.randomUUID()
type Client = {
  process?: Bun.Subprocess<'pipe', 'pipe', 'ignore'>
  videoSize?: number
  writer?: WritableStreamDefaultWriter<Uint8Array>
  controller?: AbortController
  dispose?: () => void
}

const server = Bun.serve<Client>({
  hostname: '127.0.0.1',
  port: 0,
  fetch(request, server) {
    const url = new URL(request.url)
    if (url.pathname !== path) return new Response(null, { status: 404 })
    const video = url.searchParams.get('video')
    const videoSize = video === null ? undefined : Number(video)
    if (
      videoSize !== undefined &&
      (!Number.isSafeInteger(videoSize) ||
        videoSize <= 0 ||
        videoSize > 20 * 1024 * 1024)
    ) {
      return new Response(null, { status: 400 })
    }
    if (server.upgrade(request, { data: { videoSize } })) return
    return new Response(null, { status: 400 })
  },
  websocket: {
    async open(socket) {
      if (socket.data.videoSize !== undefined) {
        const stream = new TransformStream<Uint8Array>()
        const controller = new AbortController()
        socket.data.controller = controller
        socket.data.writer = stream.writable.getWriter()
        void serveVideo(
          stream.readable,
          socket.data.videoSize,
          controller.signal,
          (url, dispose) => {
            socket.data.dispose = dispose
            socket.send(url)
          },
        ).catch(() => socket.close())
        return
      }

      const child = Bun.spawn([process.execPath, '-e', worker], {
        stdin: 'pipe',
        stdout: 'pipe',
        stderr: 'ignore',
      })
      socket.data.process = child
      child.stdin.write('eval(' + JSON.stringify(script) + ')\n')
      await child.stdin.flush()
      const decoder = new TextDecoder()
      let pending = ''
      try {
        for await (const bytes of child.stdout) {
          pending += decoder.decode(bytes, { stream: true })
          let newline: number
          while ((newline = pending.indexOf('\n')) >= 0) {
            socket.send(pending.slice(0, newline))
            pending = pending.slice(newline + 1)
          }
        }
      } finally {
        socket.close()
      }
    },
    async message(socket, data) {
      if (typeof data !== 'string') return
      if (socket.data.writer) {
        try {
          if (data === 'end') await socket.data.writer.close()
          else await socket.data.writer.write(Buffer.from(data, 'base64'))
          socket.send('ok')
        } catch {
          socket.close()
        }
        return
      }

      const sink = socket.data.process?.stdin
      if (!sink) return
      sink.write(data + '\n')
      sink.flush()
    },
    close(socket) {
      socket.data.process?.kill()
      socket.data.controller?.abort()
      socket.data.dispose?.()
      void socket.data.writer?.abort().catch(() => {})
    },
  },
})

const app = Bun.spawn(command, {
  env: {
    ...process.env,
    ONYXIA_IROH_DESKTOP_PEER: `ws://127.0.0.1:${server.port}${path}`,
  },
  stdin: 'inherit',
  stdout: 'inherit',
  stderr: 'inherit',
})
try {
  process.exitCode = await app.exited
} finally {
  await server.stop(true)
}
