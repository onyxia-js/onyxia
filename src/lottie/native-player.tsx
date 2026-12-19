import { useMemo, useRef, useState } from 'react'
import type { AppleView } from './apple-view.js'
import { loadComposition } from 'onyxia/lottie/composition.js'
import type { LottieEngine, LottieFit } from 'onyxia/lottie/types.js'

interface Playback {
  fit: LottieFit
  speed: number
  loop: boolean
  playing: boolean
  progress: number
  seekRevision: number
}

type NativeSurface = { json: string; View: typeof AppleView }

type NativeSession = NativeSurface & {
  message(value: string): void
  fail(message: string): void
}

interface NativeHost {
  load(composition: Record<string, unknown>, signal: AbortSignal): Promise<typeof AppleView>
  open(page: NativeSession): () => void
  send(playback: Playback): void
}

const nativeEngine: LottieEngine<NativeHost> = async ({
  host,
  source,
  signal,
  onError,
  onProgress,
  onEnded,
}) => {
  const composition = await loadComposition(source, signal)
  const View = await host.load(composition, signal)
  const surface: NativeSurface = { json: JSON.stringify(composition), View }

  signal.throwIfAborted()

  const playback: Playback = {
    fit: 'contain',
    speed: 1,
    loop: false,
    playing: false,
    progress: 0,
    seekRevision: 0,
  }

  let disposed = false
  let close: (() => void) | undefined
  function destroy() {
    if (disposed) {
      return
    }

    disposed = true
    close?.()
  }

  function configure(options: { fit: LottieFit; speed: number; loop: boolean }) {
    Object.assign(playback, options)
    host.send(playback)
  }

  const player = {
    destroy,
    configure,
    play() {
      playback.playing = true
      host.send(playback)
    },
    pause() {
      playback.playing = false
      host.send(playback)
    },
    seek(progress: number) {
      playback.progress = progress
      playback.seekRevision++
      host.send(playback)
    },
  }

  return new Promise((resolve, reject) => {
    let ready = false
    const timer = setTimeout(() => fail('Lottie native renderer initialization timed out.'), 15000)

    const cancel = () => {
      clearTimeout(timer)
      destroy()
      reject(signal.reason)
    }

    function fail(message: string) {
      if (disposed) {
        return
      }

      const error = new Error(message)

      if (ready) {
        onError(error)
      } else {
        clearTimeout(timer)
        signal.removeEventListener('abort', cancel)
        destroy()
        reject(error)
      }
    }

    signal.addEventListener('abort', cancel, { once: true })
    close = host.open({
      ...surface,
      fail,
      message(raw) {
        if (disposed) {
          return
        }

        let message: { type?: string; value?: unknown }

        try {
          message = JSON.parse(raw)
        } catch {
          return
        }

        if (!message || typeof message !== 'object') {
          return
        }

        const { type, value } = message

        if (type === 'ready' && !ready && typeof value === 'number' && Number.isFinite(value)) {
          ready = true
          clearTimeout(timer)
          signal.removeEventListener('abort', cancel)
          resolve({ player, duration: value })
        } else if (type === 'error' && typeof value === 'string') {
          fail(value)
        } else if (ready && type === 'progress' && typeof value === 'number') {
          onProgress(value)
        } else if (ready && type === 'ended') {
          playback.playing = false
          onEnded()
        }
      },
    })
  })
}

function NativeView({
  page,
  command,
}: {
  page: NativeSession | null
  command: { revision: number; value: string }
}) {
  if (!page) {
    return null
  }

  return (
    <page.View json={page.json} command={command.value} message={page.message} fail={page.fail} />
  )
}

export function useNativeRenderer(load: NativeHost['load']) {
  const [page, setPage] = useState<{
    document: NativeSession
    id: number
  } | null>(null)

  const nextId = useRef(0)
  const [command, setCommand] = useState({ revision: 0, value: '' })
  // Keep the engine stable when playback commands update the native view.
  const engine = useMemo<LottieEngine<HTMLDivElement>>(() => {
    const bridge: NativeHost = {
      load,
      open(page) {
        setCommand({ revision: 0, value: '' })

        const id = ++nextId.current

        setPage({ document: page, id })
        return () => setPage((current) => (current?.id === id ? null : current))
      },
      send(playback) {
        const value = JSON.stringify(playback)

        setCommand((previous) => ({
          revision: previous.revision + 1,
          value,
        }))
      },
    }

    return (options) => nativeEngine({ ...options, host: bridge })
  }, [load])

  return {
    engine,
    surface: <NativeView key={page?.id} page={page?.document ?? null} command={command} />,
  }
}
