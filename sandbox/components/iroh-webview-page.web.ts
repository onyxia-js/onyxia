import { type Connection, Endpoint } from '@daviroo/iroh-web'
import * as binding from '@daviroo/iroh-web'
import { decodeBytes, encodeBytes } from './iroh-base64'
import { sampleVideoType } from './iroh-format'

type Method = keyof typeof methods
type Reference =
  | { reader: ReadableStreamDefaultReader<Uint8Array> }
  | { writer: WritableStreamDefaultWriter<Uint8Array> }
const references = new Map<number, Reference>()
let next = 0
let endpoint: Endpoint | undefined
let connection: Connection | undefined

function readable(source: ReadableStream<Uint8Array>) {
  const id = ++next
  references.set(id, { reader: source.getReader() })
  return id
}

function writable(source: WritableStream<Uint8Array>) {
  const id = ++next
  references.set(id, { writer: source.getWriter() })
  return id
}

function peer() {
  if (!connection) throw new Error('The Iroh connection closed.')
  return connection
}

let playback:
  | {
      media: MediaSource
      video: HTMLVideoElement
      url: string
      buffer?: SourceBuffer
    }
  | undefined

function mediaSource() {
  const managed = (globalThis as { ManagedMediaSource?: typeof MediaSource })
    .ManagedMediaSource
  return managed ?? globalThis.MediaSource
}

function resetVideo() {
  if (!playback) return
  playback.video.remove()
  URL.revokeObjectURL(playback.url)
  playback = undefined
}

function mediaEvent(target: EventTarget, event: string) {
  return new Promise<void>((resolve, reject) => {
    function cleanup() {
      target.removeEventListener(event, complete)
      target.removeEventListener('error', fail)
    }

    function complete() {
      cleanup()
      resolve()
    }

    function fail() {
      cleanup()
      reject(
        new Error('The video could not be played. Try receiving it as a file.'),
      )
    }

    target.addEventListener(event, complete, { once: true })
    target.addEventListener('error', fail, { once: true })
  })
}

const methods = {
  watchable() {
    return (
      typeof document !== 'undefined' &&
      mediaSource()?.isTypeSupported(sampleVideoType) === true
    )
  },
  async videoStart() {
    resetVideo()
    const media = new (mediaSource())()
    const video = document.createElement('video')
    const url = URL.createObjectURL(media)
    const ready = mediaEvent(media, 'sourceopen')
    video.controls = true
    video.autoplay = true
    video.muted = true
    video.playsInline = true
    video.disableRemotePlayback = true
    video.style.cssText =
      'display:block;width:100%;height:100vh;background:#111'
    document.body?.style.setProperty('margin', '0')
    playback = { media, video, url }
    video.src = url
    document.body?.append(video)
    await ready
    if (playback?.media === media)
      playback.buffer = media.addSourceBuffer(sampleVideoType)
  },
  async videoBytes(value: string) {
    const buffer = playback?.buffer
    if (!buffer) throw new Error('The video player closed.')
    buffer.appendBuffer(decodeBytes(value).slice())
    await mediaEvent(buffer, 'updateend')
  },
  videoFinish() {
    playback?.media.endOfStream()
  },
  resetVideo,
  async bind(alpns: string[], relayUrls?: string[] | null) {
    await (
      binding as typeof binding & { initializeIroh(): Promise<void> }
    ).initializeIroh()
    endpoint = await Endpoint.bindLookupOnly({
      alpns,
      relayUrls: relayUrls ?? undefined,
    })
  },
  async inviteTicket() {
    if (!endpoint) throw new Error('The Iroh endpoint closed.')
    await endpoint.online()
    return endpoint.addr.toTicket()
  },
  async accept() {
    connection = await endpoint?.accept()
    return !!connection
  },
  async connect(ticket: string, protocol: string) {
    if (!endpoint) throw new Error('The Iroh endpoint closed.')
    connection = await endpoint.connect(ticket, protocol)
  },
  async bi(open: boolean) {
    const stream = await (open ? peer().openBi() : peer().acceptBi())
    return [readable(stream.readable), writable(stream.writable)]
  },
  async receive() {
    return readable(await peer().acceptUni())
  },
  async send() {
    return writable(await peer().openUni())
  },
  async read(id: number) {
    const reference = references.get(id)
    if (!reference || !('reader' in reference))
      throw new Error('The Iroh stream closed.')
    const next = await reference.reader.read()
    if (next.done) {
      references.delete(id)
      return null
    }
    return encodeBytes(next.value)
  },
  async write(id: number, value: string) {
    const reference = references.get(id)
    if (!reference || !('writer' in reference))
      throw new Error('The Iroh stream closed.')
    await reference.writer.write(decodeBytes(value))
  },
  async finish(id: number) {
    const reference = references.get(id)
    if (!reference || !('writer' in reference)) return
    references.delete(id)
    await reference.writer.close()
  },
  closeConnection() {
    connection?.close()
  },
  async closed() {
    await peer().closed
  },
  async close() {
    connection?.close()
    connection = undefined
    const active = endpoint
    endpoint = undefined
    references.clear()
    await active?.close()
  },
}

type PageWindow = typeof globalThis & {
  ReactNativeWebView: { postMessage(message: string): void }
  irohRPC(id: number, method: Method, args: unknown[]): Promise<void>
}
const page = globalThis as PageWindow

page.irohRPC = async (id, method, args) => {
  try {
    const call = methods[method] as (...args: unknown[]) => unknown
    const result = await call(...args)
    page.ReactNativeWebView.postMessage(JSON.stringify({ id, result }))
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'The Iroh operation failed.'
    page.ReactNativeWebView.postMessage(JSON.stringify({ id, error: message }))
  }
}
page.ReactNativeWebView.postMessage(JSON.stringify({ ready: true }))
