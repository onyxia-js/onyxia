import { One } from 'one'
import { makeSoundBank } from 'onyxia/sounds/bank.js'
import type { SoundBank, SoundBankOptions } from 'onyxia/sounds/types.js'

export type {
  PlaySoundOptions,
  SoundBank,
  SoundBankOptions,
  SoundCapabilities,
  SoundSource,
} from 'onyxia/sounds/types.js'

/** Create an owned bank of named, overlapping sound effects. */
export function createSoundBank(options?: SoundBankOptions): SoundBank {
  let supported =
    One.platform !== 'windows' &&
    (One.platform !== 'web' ||
      typeof Reflect.get(globalThis, 'Audio') === 'function')

  if (supported && One.platform !== 'web') {
    try {
      One.Audio.createPlayer(null).remove()
    } catch {
      supported = false
    }
  }

  return makeSoundBank(
    (source) => One.Audio.createPlayer(source, { updateInterval: 50 }),
    {
      supported,
      userGestureRequired: One.platform === 'web',
      ...(!supported
        ? { reason: `Audio playback is unavailable on ${One.platform}.` }
        : {}),
    },
    options,
  )
}
