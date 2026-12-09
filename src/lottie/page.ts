import type { LottieFit } from './types.ts'
import { lottieWeb } from './web.ts'

export interface Playback {
  fit: LottieFit
  speed: number
  loop: boolean
  playing: boolean
  progress: number
  seekRevision: number
}

const page = globalThis as unknown as {
  document: { body: HTMLDivElement }
  addEventListener(
    type: 'message',
    listener: (event: { data: string }) => void,
  ): void
  ReactNativeWebView: { postMessage(value: string): void }
  onyxiaComposition: object
  onyxiaUpdate(value: Playback): void
}

const emit = (type: string, value?: number | string) =>
  page.ReactNativeWebView.postMessage(JSON.stringify({ type, value }))

const abort = new AbortController()

void lottieWeb({
  host: page.document.body,
  source: { data: page.onyxiaComposition },
  signal: abort.signal,
  onProgress: (progress) => emit('progress', progress),
  onEnded: () => emit('ended'),
  onError: (error) => emit('error', error.message),
}).then(
  ({ player, duration }) => {
    let seekRevision = 0

    page.onyxiaUpdate = (value) => {
      try {
        player.configure(value)
        if (value.seekRevision !== seekRevision) {
          seekRevision = value.seekRevision
          player.seek(value.progress)
        }

        if (value.playing) {
          player.play()
        } else {
          player.pause()
        }
      } catch (error) {
        emit('error', String(error))
      }
    }

    page.addEventListener('message', ({ data }) => {
      if (typeof data !== 'string') {
        return
      }

      try {
        const value = JSON.parse(data) as Playback | null

        if (value && typeof value.seekRevision === 'number') {
          page.onyxiaUpdate(value)
        }
      } catch {
        // The WebView can deliver unrelated messages.
      }
    })

    emit('ready', duration)
  },
  (error) => emit('error', String(error)),
)
