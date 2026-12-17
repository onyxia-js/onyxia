import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { useRenderer } from './renderer'
import type {
  LottieController,
  LottieEngine,
  LottieOptions,
  LottiePlayer,
  LottieState,
} from 'onyxia/lottie/types.js'

const idle: LottieState = {
  status: 'idle',
  duration: 0,
  progress: 0,
  playing: false,
}

function clamp(progress: number) {
  return Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0
}

function configure(player: LottiePlayer, options: LottieOptions) {
  const { fit = 'contain', speed = 1, loop = false } = options

  player.configure({
    fit,
    speed: Number.isFinite(speed) && speed > 0 ? speed : 1,
    loop,
  })
}

/** Override playback with a custom engine and its matching host type. */
export function useLottie<Host>(
  options: LottieOptions,
  engine: LottieEngine<Host>,
): LottieController<Host>

/**
 * Use the platform renderer for playback. Attach the host and render the returned surface inside it. A custom engine may use a different host type.
 *
 * @featured
 */
export function useLottie(
  options: LottieOptions,
  engine?: LottieEngine<HTMLDivElement>,
): LottieController<HTMLDivElement>

export function useLottie<Host>(options: LottieOptions, override?: LottieEngine<Host>) {
  const renderer = useRenderer()
  const engine = override ?? renderer.engine
  // The overloads pair each renderer with its own host. Only that renderer receives the ref.
  const [host, attach] = useState<(Host & HTMLDivElement) | null>(null)
  const [state, setState] = useState(idle)
  const current = useRef(idle)
  const latest = useRef(options)
  const session = useRef<{
    player?: LottiePlayer
    intent: boolean
    position?: number
    fail(error: unknown): void
  } | null>(null)

  const { reloadKey } = options
  const url = options.source && 'url' in options.source ? options.source.url : undefined

  const data = options.source && 'data' in options.source ? options.source.data : undefined

  const source = useMemo(() => {
    if (data !== undefined) {
      return { data, reloadKey }
    }

    if (url !== undefined) {
      return { url, reloadKey }
    }
  }, [data, url, reloadKey])

  useLayoutEffect(() => {
    latest.current = options
  })

  const update = useCallback((next: LottieState) => {
    current.current = next
    setState(next)
  }, [])

  const position = useCallback(
    (progress: number) => {
      const next = clamp(progress)

      if (current.current.progress !== next) {
        update({ ...current.current, progress: next })
        latest.current.onProgress?.(next)
      }
    },
    [update],
  )

  const seek = useCallback(
    (progress: number) => {
      const active = session.current

      if (!active) {
        return
      }

      active.position = clamp(progress)
      if (!active.player) {
        return
      }

      try {
        active.player.seek(active.position)
        if (current.current.status === 'ended') {
          update({ ...current.current, status: 'ready' })
        }

        position(active.position)
      } catch (error) {
        active.fail(error)
      }
    },
    [position, update],
  )

  const playback = useCallback(() => {
    const active = session.current

    if (!active?.player) {
      return
    }

    const playing = latest.current.playing ?? active.intent

    try {
      if (playing && current.current.status === 'ended') {
        seek(0)
      }

      if (!active.player) {
        return
      }

      if (playing) {
        active.player.play()
      } else {
        active.player.pause()
      }

      update({ ...current.current, playing })
    } catch (error) {
      active.fail(error)
    }
  }, [seek, update])

  useLayoutEffect(() => {
    if (host === null || !source) {
      update(idle)
      return
    }

    const abort = new AbortController()
    const active: NonNullable<typeof session.current> = {
      intent: latest.current.autoPlay ?? true,
      fail(error) {
        if (abort.signal.aborted) {
          return
        }

        dispose()

        const failure = error instanceof Error ? error : new Error(String(error))

        update({ ...idle, status: 'error', error: failure })
        latest.current.onError?.(failure)
      },
    }

    function dispose() {
      const player = active.player

      active.player = undefined
      abort.abort()
      player?.destroy()
    }

    session.current = active
    update({ ...idle, status: 'loading' })

    void (async () => {
      try {
        const result = await engine({
          host,
          source,
          signal: abort.signal,
          onProgress: (progress) => {
            if (active.player) {
              position(progress)
            }
          },
          onEnded: () => {
            if (!active.player || current.current.status === 'ended') {
              return
            }

            active.intent = false
            update({ ...current.current, status: 'ended', playing: false })
            position(1)
            latest.current.onEnded?.()
          },
          onError: active.fail,
        })

        if (abort.signal.aborted) {
          result.player.destroy()
          return
        }

        active.player = result.player
        configure(result.player, latest.current)
        update({ ...idle, status: 'ready', duration: result.duration })
        seek(latest.current.progress ?? active.position ?? 0)
        if (abort.signal.aborted) {
          return
        }

        playback()
        if (!abort.signal.aborted) {
          latest.current.onLoaded?.(result.duration)
        }
      } catch (error) {
        active.fail(error)
      }
    })()

    return () => {
      session.current = null
      dispose()
    }
  }, [host, source, engine, position, update, seek, playback])

  const { fit, speed, loop } = options

  useEffect(() => {
    const active = session.current

    if (!active?.player) {
      return
    }

    try {
      configure(active.player, { fit, speed, loop })
    } catch (error) {
      active.fail(error)
    }
  }, [fit, speed, loop])

  useEffect(() => {
    if (options.progress !== undefined) {
      seek(options.progress)
    }
  }, [options.progress, seek])

  useEffect(() => {
    if (session.current && options.playing !== undefined) {
      session.current.intent = options.playing
    }

    playback()
  }, [options.playing, playback])

  const commands = useMemo(
    () => ({
      play() {
        if (session.current && latest.current.playing === undefined) {
          session.current.intent = true
          playback()
        }
      },
      pause() {
        if (session.current && latest.current.playing === undefined) {
          session.current.intent = false
          playback()
        }
      },
      stop() {
        if (session.current && latest.current.playing === undefined) {
          session.current.intent = false
          playback()
        }

        seek(0)
      },
      seek,
    }),
    [playback, seek],
  )

  return { attach, state, ...commands, surface: override ? null : renderer.surface }
}
