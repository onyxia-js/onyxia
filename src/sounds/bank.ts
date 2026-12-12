import type { AudioPlayer, AudioStatus } from 'one'
import type {
  SoundBank,
  SoundBankOptions,
  SoundCapabilities,
  SoundSource,
} from 'onyxia/sounds/types.js'

type CreatePlayer = (source: string) => AudioPlayer
type Clip = {
  source: string
  player?: AudioPlayer
  ready: boolean
  cancel: () => void
}

type Voice = { name: string; cancel: () => void }

/** @internal */
export function makeSoundBank(
  createPlayer: CreatePlayer,
  host: Pick<SoundCapabilities, 'supported' | 'userGestureRequired' | 'reason'>,
  { maxVoices = 6 }: SoundBankOptions = {},
): SoundBank {
  const limit = Number.isFinite(maxVoices)
    ? Math.max(1, Math.floor(maxVoices))
    : 6

  const clips = new Map<string, Clip>()
  const voices: Voice[] = []
  let disposed = false

  function stop(name?: string) {
    for (const voice of [...voices]) {
      if (name === undefined || voice.name === name) {
        voice.cancel()
      }
    }
  }

  return {
    capabilities: () => ({ ...host, maxVoices: host.supported ? limit : 0 }),
    async load(name: string, input: SoundSource) {
      if (disposed) {
        throw new Error('SoundBank is disposed')
      }

      if (!host.supported) {
        throw new Error(host.reason ?? 'Audio playback is unavailable')
      }

      stop(name)

      const previous = clips.get(name)

      clips.delete(name)
      previous?.cancel()

      const source = typeof input === 'string' ? input : input.uri
      const player = createPlayer(source)
      let cancel = () => {}
      const clip: Clip = {
        source,
        player,
        ready: false,
        cancel: () => cancel(),
      }

      clips.set(name, clip)
      try {
        await new Promise<void>((resolve, reject) => {
          let settled = false
          let subscription: { remove(): void } | undefined
          const finish = (error?: Error) => {
            if (settled) {
              return
            }

            settled = true
            subscription?.remove()
            if (error) {
              reject(error)
            } else {
              resolve()
            }
          }

          cancel = () => {
            finish(new Error(`Sound load '${name}' was cancelled`))
            if (clip.player === player) {
              clip.player = undefined
              player.remove()
            }
          }

          const check = (status: AudioStatus) => {
            if (status.error) {
              finish(
                new Error(`Failed to load sound '${name}': ${status.error}`),
              )
            } else if (status.isLoaded) {
              clip.ready = true
              finish()
            }
          }

          subscription = player.addListener('playbackStatusUpdate', check)
          check(player.getStatus())
        })

        if (disposed || clips.get(name) !== clip) {
          throw new Error(`Sound load '${name}' was cancelled`)
        }
      } catch (error) {
        if (clips.get(name) === clip) {
          clips.delete(name)
        }

        player.remove()
        throw error
      }
    },
    play(name, { volume = 1 } = {}) {
      const clip = clips.get(name)

      if (!clip || disposed || !host.supported) {
        return Promise.resolve(false)
      }

      while (voices.length >= limit) {
        voices[0]?.cancel()
      }

      let player: AudioPlayer

      try {
        if (clip.ready && clip.player) {
          player = clip.player
          clip.player = undefined
        } else {
          player = createPlayer(clip.source)
        }
      } catch {
        return Promise.resolve(false)
      }

      return new Promise<boolean>((resolve) => {
        let settled = false
        let removed = false
        let subscription: { remove(): void } | undefined
        const finish = (started: boolean) => {
          if (!settled) {
            settled = true
            resolve(started)
          }
        }

        const remove = () => {
          if (removed) {
            return
          }

          removed = true

          const index = voices.indexOf(voice)

          if (index !== -1) {
            voices.splice(index, 1)
          }

          subscription?.remove()
          player.remove()
        }

        const voice: Voice = {
          name,
          cancel: () => {
            finish(false)
            remove()
          },
        }

        voices.push(voice)
        try {
          player.volume = Number.isFinite(volume)
            ? Math.max(0, Math.min(1, volume))
            : 1

          subscription = player.addListener(
            'playbackStatusUpdate',
            (status) => {
              if (status.error) {
                finish(false)
                remove()
              } else {
                if (status.playing || status.didJustFinish) {
                  finish(true)
                }

                if (status.didJustFinish) {
                  remove()
                }
              }
            },
          )

          // Do not await loading here: web playback must start in the gesture handler.
          player.play()
        } catch {
          voice.cancel()
        }
      })
    },
    stop,
    dispose() {
      if (disposed) {
        return
      }

      disposed = true
      stop()
      for (const clip of clips.values()) {
        clip.cancel()
      }

      clips.clear()
    },
  }
}
